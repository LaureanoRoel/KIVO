import { useEffect, useRef, useState } from "react";
import { useAvisos } from "@/components/organismos/Avisos";
import { cambiarActivo, obtenerProducto, obtenerProductos } from "@/services/catalogo";
import { variantesCriticas } from "@/services/dashboard";
import { obtenerPedidos } from "@/services/pedidos";

const idsCriticos = (productos) => variantesCriticas(productos).map((item) => item.varianteId);
const unir = (a, b) => [...new Set([...a, ...b])];

// Datos del Inicio (#132) y de Reportes (#133): los pedidos y el catálogo del emprendimiento, traídos una vez.
// Las cuentas se hacen con services/dashboard.js y se recalculan solas cuando algo cambia en la pantalla.
// También maneja el "control rápido" de stock: las variantes críticas al entrar quedan fijas en la lista
// (aunque se repongan, así se ve la pastilla pasar a "En stock") hasta que se vuelve a entrar.
export function useDatosNegocio(emprendimientoId) {
  const { mostrarAviso } = useAvisos();
  const [intento, setIntento] = useState(0); // sube con "Reintentar"
  const clave = `${emprendimientoId}:${intento}`;
  const [datos, setDatos] = useState({ clave: null, pedidos: [], productos: [], fijados: [], error: null });
  const cambiando = useRef(new Set()); // productos con un "disponible / inactivo" mandándose (#183)

  useEffect(() => {
    let vigente = true;
    Promise.all([obtenerPedidos(emprendimientoId), obtenerProductos(emprendimientoId)])
      .then(([pedidos, productos]) => vigente && setDatos({ clave, pedidos, productos, fijados: idsCriticos(productos), error: null }))
      .catch((error) => vigente && setDatos({ clave, pedidos: [], productos: [], fijados: [], error: error.message }));
    return () => {
      vigente = false;
    };
  }, [emprendimientoId, clave]);

  const { pedidos, productos, fijados } = datos;

  function reemplazarPedido(actualizado) {
    setDatos((anterior) => ({ ...anterior, pedidos: anterior.pedidos.map((p) => (p.id === actualizado.id ? actualizado : p)) }));
  }

  // Después de confirmar un pedido (descuenta stock): se vuelve a pedir todo, sin pantalla de carga.
  function refrescarTodo() {
    Promise.all([obtenerPedidos(emprendimientoId), obtenerProductos(emprendimientoId)])
      .then(([nuevosPedidos, nuevosProductos]) =>
        setDatos((anterior) => ({
          ...anterior,
          pedidos: nuevosPedidos,
          productos: nuevosProductos,
          fijados: unir(anterior.fijados, idsCriticos(nuevosProductos)),
        })),
      )
      .catch(() => {}); // si falla, queda lo que ya se ve
  }

  // El contador ya guardó el ajuste: aviso y producto al día (stock y alerta).
  async function guardarStock(productoId, mensaje) {
    mostrarAviso({ mensaje: `Listo. ${mensaje}`, tono: "exito" });
    try {
      const actualizado = await obtenerProducto(emprendimientoId, productoId);
      if (actualizado) setDatos((anterior) => ({ ...anterior, productos: anterior.productos.map((p) => (p.id === productoId ? actualizado : p)) }));
    } catch {
      refrescarTodo();
    }
  }

  // Cambio optimista (igual que en el catálogo): se ve al instante y, si falla, vuelve atrás con un aviso.
  async function cambiarDisponible(producto, activo) {
    // Otro toque mientras se guarda el mismo producto no manda nada (#183): evita dos cambios cruzados.
    if (cambiando.current.has(producto.id)) return;
    cambiando.current.add(producto.id);
    const actualizar = (valor) =>
      setDatos((anterior) => ({ ...anterior, productos: anterior.productos.map((p) => (p.id === producto.id ? { ...p, activo: valor } : p)) }));
    actualizar(activo);
    try {
      await cambiarActivo(emprendimientoId, producto.id, activo);
      mostrarAviso({
        mensaje: activo ? `“${producto.nombre}” está disponible otra vez.` : `Pausamos “${producto.nombre}”. No va a aparecer para armar pedidos.`,
        tono: "exito",
      });
    } catch (error) {
      actualizar(!activo);
      mostrarAviso({ mensaje: error.message, tono: "error" });
    } finally {
      cambiando.current.delete(producto.id);
    }
  }

  // Las variantes fijadas, con sus datos al día (stock y si el producto está pausado).
  const itemsStock = fijados
    .map((varianteId) => {
      const producto = productos.find((p) => p.variantes.some((v) => v.id === varianteId));
      return producto ? { producto, variante: producto.variantes.find((v) => v.id === varianteId) } : null;
    })
    .filter(Boolean);

  return {
    cargando: datos.clave !== clave,
    error: datos.error,
    reintentar: () => setIntento((n) => n + 1),
    pedidos,
    productos,
    itemsStock,
    reemplazarPedido,
    refrescarTodo,
    guardarStock,
    cambiarDisponible,
    avisarError: (mensaje) => mostrarAviso({ mensaje, tono: "error" }),
  };
}
