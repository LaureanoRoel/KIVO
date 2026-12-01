"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import EstadoError from "@/components/moleculas/EstadoError";
import EstadoVacio from "@/components/moleculas/EstadoVacio";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import { useSesion } from "@/features/auth/SesionContext";
import { fechaYHora } from "@/features/pedidos/esquemas";
import FormularioPedido from "@/features/pedidos/FormularioPedido";
import PedidoCreado from "@/features/pedidos/PedidoCreado";
import { obtenerProductos } from "@/services/catalogo";
import { crearCliente, obtenerClientes, soloDigitos } from "@/services/clientes";
import { crearPedido } from "@/services/pedidos";

// Tarjeta blanca del nuevo diseño. En desktop ocupa las columnas del centro de la grilla (docs/ux-ui/grilla.md):
// 12 en pantallas medianas, 10 desde xl y 8 desde 2xl, unos 760 px como en el diseño.
// El padding tiene que coincidir con los márgenes negativos del pie del formulario (FormularioPedido).
const tarjeta = "flex flex-col gap-6 rounded-tarjeta border border-borde bg-superficie p-4 sm:p-6 lg:p-7";

// Carga manual de un pedido (#56, #57): trae catálogo y clientes, y guarda en "Recibido".
// Al guardar, la misma pantalla pasa a "¡Pedido creado!" con el resumen para compartir.
// ?cliente=<id> (desde "Crear pedido" de la ficha del cliente) llega con ese cliente ya elegido.
export default function PantallaNuevoPedido() {
  const clienteInicialId = useSearchParams().get("cliente");
  const { emprendimientoActivo } = useSesion();
  const emprendimientoId = emprendimientoActivo.id;
  const [carga, setCarga] = useState({ clave: null, productos: [], clientes: [], error: null });
  const [intento, setIntento] = useState(0);
  // Pedido recién creado, con la clave del emprendimiento: si se cambia de emprendimiento, vuelve el formulario.
  const [creado, setCreado] = useState(null);
  const clave = `${emprendimientoId}:${intento}`;

  useEffect(() => {
    let vigente = true;
    Promise.all([obtenerProductos(emprendimientoId), obtenerClientes(emprendimientoId)])
      .then(([productos, clientes]) => vigente && setCarga({ clave, productos, clientes, error: null }))
      .catch((error) => vigente && setCarga({ clave, productos: [], clientes: [], error: error.message }));
    return () => {
      vigente = false;
    };
  }, [emprendimientoId, clave]);

  // Cliente nuevo: se guarda primero (POST /api/clients) y el pedido lleva su id. Si el pedido falla después,
  // el reintento reutiliza ese cliente en vez de chocar con su propio teléfono (409).
  // Un teléfono que ya tenía otro cliente sale como ClienteDuplicado y lo resuelve el formulario.
  const clienteCreado = useRef(null);

  async function obtenerClienteId(datos) {
    if (datos.modoCliente !== "nuevo") return datos.clienteId;
    if (clienteCreado.current?.telefono !== soloDigitos(datos.clienteTelefono)) {
      clienteCreado.current = await crearCliente(emprendimientoId, { nombre: datos.clienteNombre, telefono: datos.clienteTelefono });
    }
    return clienteCreado.current.id;
  }

  // Un pedido se guarda una sola vez (#183): aunque se toque dos veces "Crear pedido" (o Enter) antes de que el
  // botón se deshabilite, la ref corta el segundo envío. Un pedido repetido es plata mal contada. Después, el
  // formulario deja lugar a "¡Pedido creado!", así que tampoco se puede volver a mandar.
  const guardando = useRef(false);

  async function guardar(datos) {
    if (guardando.current) return;
    guardando.current = true;
    try {
      const clienteId = await obtenerClienteId(datos);
      const pedido = await crearPedido(emprendimientoId, {
        clienteId,
        origen: datos.origen,
        estadoCobro: datos.cobro,
        modalidadEntrega: datos.modalidadEntrega,
        fechaPrevista: new Date(fechaYHora(datos)).toISOString(),
        direccion: datos.modalidadEntrega === "envio" ? datos.direccion : "",
        observaciones: datos.observaciones,
        items: datos.items,
      });
      clienteCreado.current = null;
      setCreado({ clave, pedido });
    } finally {
      guardando.current = false;
    }
  }

  if (carga.clave !== clave) return <PantallaCarga mensaje="Preparando el formulario…" />;

  if (creado?.clave === clave) {
    return (
      <ContenedorPagina>
        <div className={`${tarjeta} lg:col-span-8 lg:col-start-3 xl:col-span-6 xl:col-start-4`}>
          <PedidoCreado pedido={creado.pedido} nombreEmprendimiento={emprendimientoActivo.nombre} />
        </div>
      </ContenedorPagina>
    );
  }

  return (
    <ContenedorPagina>
      <div className={`${tarjeta} lg:col-span-12 xl:col-span-10 xl:col-start-2 2xl:col-span-8 2xl:col-start-3`}>
        <header className="flex flex-col gap-1" data-recorrido="nuevo-pedido">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Nuevo pedido</p>
            <Link href="/pedidos" className={clasesBoton({ variante: "secundario" })}>
              Cerrar
            </Link>
          </div>
          <h1 className="text-titulo">Creá una nueva venta</h1>
          <p className="text-sm text-texto-suave">Completá los datos. El pedido se agregará a Recibidos.</p>
        </header>
        {carga.error ? (
          <EstadoError mensaje={carga.error} onReintentar={() => setIntento((n) => n + 1)} />
        ) : !carga.productos.some((p) => p.activo) ? (
          <EstadoVacio icono="catalogo" titulo="Primero cargá un producto" texto="Para armar un pedido necesitás al menos un producto activo en tu catálogo.">
            <Link href="/catalogo/nuevo" className={clasesBoton({ variante: "acento" })}>
              <Icono nombre="mas" className="size-4" />
              Agregar producto base
            </Link>
          </EstadoVacio>
        ) : (
          <FormularioPedido
            productos={carga.productos}
            clientes={carga.clientes}
            clienteInicialId={clienteInicialId}
            modalidades={emprendimientoActivo.modalidadesEntrega}
            onGuardar={guardar}
          />
        )}
      </div>
    </ContenedorPagina>
  );
}
