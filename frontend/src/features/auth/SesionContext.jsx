"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from "react";
import { EVENTO_SESION_VENCIDA } from "@/services/api";
import * as authService from "@/services/auth";
import { inactividadVencida, marcarActividad } from "@/services/inactividad";

const SesionContext = createContext(null);

// cargando: true mientras se lee la sesión guardada (evita el parpadeo hacia /acceso al recargar).
// motivoCierre: por qué se cerró sola la sesión, para explicarlo en /acceso: "vencida" (#23) o "inactividad" (pasaron
// 15 minutos sin usar la app, ver services/inactividad.js).
// vueltaDelCorreo: "confirmado" o "vencido" si se llegó desde el link del mail de confirmación.
const estadoInicial = { cargando: true, sesion: null, motivoCierre: null, vueltaDelCorreo: null };

const REVISAR_VENCIMIENTO_CADA_MS = 30 * 1000;

function reducer(estado, accion) {
  const vueltaDelCorreo = accion.vueltaDelCorreo ?? null;
  switch (accion.tipo) {
    case "sesion-cargada":
      return { cargando: false, sesion: accion.sesion, motivoCierre: null, vueltaDelCorreo };
    case "sesion-cerrada":
      return { cargando: false, sesion: null, motivoCierre: null, vueltaDelCorreo };
    case "sesion-vencida":
      return { cargando: false, sesion: null, motivoCierre: "vencida", vueltaDelCorreo };
    case "sesion-inactiva":
      return { cargando: false, sesion: null, motivoCierre: "inactividad", vueltaDelCorreo };
    // Terminó u omitió el recorrido guiado: se marca ya, sin esperar a que se guarde.
    case "recorrido-visto":
      if (!estado.sesion) return estado;
      return { ...estado, sesion: { ...estado.sesion, usuario: { ...estado.sesion.usuario, recorridoVisto: true } } };
    default:
      return estado;
  }
}

export function SesionProvider({ children }) {
  const [estado, dispatch] = useReducer(reducer, estadoInicial);

  useEffect(() => {
    // Se lee una sola vez al abrir la app: si se llega a "/", RedireccionInicial lleva a /acceso y el aviso sigue.
    const vueltaDelCorreo = authService.leerVueltaDelCorreo();
    authService
      .obtenerSesion()
      .then(async (sesion) => {
        // Se volvió a abrir la app después de más de 15 minutos sin usarla: la sesión no sigue abierta. Si se llega
        // desde el link del mail de confirmación, la sesión es nueva y no cuenta.
        if (sesion && !vueltaDelCorreo && inactividadVencida()) {
          await authService.cerrarSesion().catch(() => {});
          dispatch({ tipo: "sesion-inactiva" });
          return;
        }
        if (sesion) marcarActividad({ guardarYa: true });
        dispatch({ tipo: "sesion-cargada", sesion, vueltaDelCorreo });
      })
      .catch((error) =>
        dispatch({ tipo: error instanceof authService.SesionVencida ? "sesion-vencida" : "sesion-cerrada", vueltaDelCorreo }),
      );
  }, []);

  // Mientras la app está abierta: revisar cada tanto y al volver a la pestaña si la sesión venció.
  const hayUsuario = Boolean(estado.sesion);
  useEffect(() => {
    if (!hayUsuario) return;
    const revisar = () => {
      if (!authService.sesionVigente()) authService.cerrarSesion().then(() => dispatch({ tipo: "sesion-vencida" }));
    };
    // La API respondió 401 (token vencido o inválido): se cierra la sesión con el mismo aviso (#184).
    const alResponder401 = () => authService.cerrarSesion().then(() => dispatch({ tipo: "sesion-vencida" }));
    const intervalo = setInterval(revisar, REVISAR_VENCIMIENTO_CADA_MS);
    window.addEventListener("focus", revisar);
    window.addEventListener(EVENTO_SESION_VENCIDA, alResponder401);
    return () => {
      clearInterval(intervalo);
      window.removeEventListener("focus", revisar);
      window.removeEventListener(EVENTO_SESION_VENCIDA, alResponder401);
    };
  }, [hayUsuario]);

  // Al ingresar, el reloj de inactividad arranca de cero (si no, una marca vieja la cerraría enseguida).
  const ingresar = useCallback(async (credenciales) => {
    const sesion = await authService.iniciarSesion(credenciales);
    marcarActividad({ guardarYa: true });
    dispatch({ tipo: "sesion-cargada", sesion });
  }, []);

  const ingresarDemo = useCallback(async () => {
    const sesion = await authService.iniciarSesionDemo();
    marcarActividad({ guardarYa: true });
    dispatch({ tipo: "sesion-cargada", sesion });
  }, []);

  // Devuelve { requiereConfirmacion } para que el formulario muestre "Revisá tu correo".
  const registrar = useCallback(async (datos) => {
    const { sesion, requiereConfirmacion } = await authService.registrarCuenta(datos);
    if (sesion) {
      marcarActividad({ guardarYa: true });
      dispatch({ tipo: "sesion-cargada", sesion });
    }
    return { requiereConfirmacion };
  }, []);

  const salir = useCallback(async () => {
    await authService.cerrarSesion();
    dispatch({ tipo: "sesion-cerrada" });
  }, []);

  // Pasaron 15 minutos sin usar la app (AvisoInactividad): se cierra la sesión y /acceso explica por qué. Aunque falle
  // el aviso a Supabase (sin conexión), en pantalla se cierra igual.
  const cerrarPorInactividad = useCallback(async () => {
    await authService.cerrarSesion().catch(() => {});
    dispatch({ tipo: "sesion-inactiva" });
  }, []);

  const cambiarEmprendimiento = useCallback(async (emprendimientoId) => {
    const sesion = await authService.cambiarEmprendimiento(emprendimientoId);
    dispatch({ tipo: "sesion-cargada", sesion });
  }, []);

  // opciones: { activar } (ver services/auth-supabase.js).
  const crearEmprendimiento = useCallback(async (datos, opciones) => {
    const sesion = await authService.crearEmprendimiento(datos, opciones);
    dispatch({ tipo: "sesion-cargada", sesion });
  }, []);

  // Devuelve { aviso } si se guardó todo menos algo que backend todavía no permite (ej. subir el logo).
  const actualizarEmprendimiento = useCallback(async (emprendimientoId, datos) => {
    const { aviso, ...sesion } = await authService.actualizarEmprendimiento(emprendimientoId, datos);
    dispatch({ tipo: "sesion-cargada", sesion });
    return { aviso };
  }, []);

  // Si no se puede guardar en la cuenta (sin conexión), queda guardado en este navegador: no hace falta avisar.
  const marcarRecorridoVisto = useCallback(async () => {
    dispatch({ tipo: "recorrido-visto" });
    await authService.marcarRecorridoVisto().catch(() => {});
  }, []);

  const valor = useMemo(() => {
    const { sesion } = estado;
    const emprendimientoActivo =
      sesion?.emprendimientos.find((e) => e.id === sesion.emprendimientoActivoId) ?? null;
    return {
      ...estado,
      emprendimientoActivo,
      ingresar,
      ingresarDemo,
      registrar,
      salir,
      cerrarPorInactividad,
      cambiarEmprendimiento,
      crearEmprendimiento,
      actualizarEmprendimiento,
      marcarRecorridoVisto,
    };
  }, [
    estado,
    ingresar,
    ingresarDemo,
    registrar,
    salir,
    cerrarPorInactividad,
    cambiarEmprendimiento,
    crearEmprendimiento,
    actualizarEmprendimiento,
    marcarRecorridoVisto,
  ]);

  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>;
}

export function useSesion() {
  const contexto = useContext(SesionContext);
  if (!contexto) throw new Error("useSesion se tiene que usar dentro de <SesionProvider>.");
  return contexto;
}
