"use client";

import { useState } from "react";
import Link from "next/link";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import CampoTexto from "@/components/atomos/CampoTexto";
import Icono from "@/components/atomos/Icono";
import MiniaturaProducto from "@/components/atomos/MiniaturaProducto";
import CampoFormulario from "@/components/moleculas/CampoFormulario";
import Dialogo from "@/components/organismos/Dialogo";
import { CANTIDAD_MAXIMA, esquemaPedido, telefonoCompleto } from "@/features/pedidos/esquemas";
import { COBRO, MODALIDADES } from "@/features/pedidos/presentacion";
import SelectorProducto from "@/features/pedidos/SelectorProducto";
import { aCampoFechaHora, formatearMoneda, pluralizar } from "@/lib/formato";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { soloDigitos } from "@/services/clientes";
import { mostrarErrorEnFormulario } from "@/lib/erroresDeFormulario";

// Botones − y + del contador de cantidad (40 × 40 px, como el del catálogo).
const botonContador =
  "flex h-full w-10 items-center justify-center text-texto hover:bg-fondo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primario";

// Opciones del nuevo diseño. Son radios escondidos (sr-only) dentro de un <label>: `has-checked:` pinta el label
// cuando su radio está elegido.
// - Oscuras (origen y tipo de cliente): la elegida va en el color principal.
const opcionOscura =
  "flex min-h-12 cursor-pointer items-center justify-center rounded-control bg-primario-suave px-2 text-center text-sm leading-tight font-semibold text-texto has-checked:bg-primario has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primario";
// - Suaves (entrega y pago): la elegida suma borde y tilde, así no depende solo del color.
const opcionSuave =
  "group flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-control border-2 border-transparent bg-primario-suave px-3 py-2 text-center text-sm leading-tight font-semibold text-texto has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primario";
const colorEntrega = "has-checked:border-primario has-checked:bg-lila-suave";
const colorCobro = {
  pendiente: "has-checked:border-alerta has-checked:bg-alerta-suave has-checked:text-alerta-texto",
  pagado: "has-checked:border-exito has-checked:bg-exito-suave has-checked:text-exito-texto",
};

// En el formulario, el origen "manual" se llama como en el diseño; en las tarjetas sigue siendo "Local".
const ORIGENES_FORMULARIO = [
  ["manual", "Ingreso manual"],
  ["whatsapp", "WhatsApp"],
  ["instagram", "Instagram"],
];

// Columnas de la tabla de productos en desktop: producto, cantidad, precio, subtotal y quitar.
const columnasTabla = "lg:grid-cols-[minmax(0,1fr)_8.5rem_6.5rem_6.5rem_3rem]";

const normalizar = (texto) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// ¿El nombre escrito es el del cliente guardado? Cada palabra escrita tiene que estar en su nombre, sin mirar tildes
// ni mayúsculas: "maria" es "María Pérez", pero "Juan" no es "Juana López". Sin nombre escrito no se asume nada.
function esElMismoNombre(escrito, guardado) {
  const palabras = (texto) => normalizar(texto ?? "").split(/\s+/).filter(Boolean);
  const suyas = new Set(palabras(guardado));
  const escritas = palabras(escrito);
  return escritas.length > 0 && escritas.every((palabra) => suyas.has(palabra));
}

// ["2026-10-14", "18:30"] (formato de los inputs date y time, en hora local) para dentro de 2 horas.
function fechaSugerida() {
  const fecha = new Date(Date.now() + 2 * 60 * 60 * 1000);
  fecha.setMinutes(fecha.getMinutes() < 30 ? 30 : 60, 0, 0);
  return aCampoFechaHora(fecha).split("T");
}

// Nuevo pedido (#56, #57), con el nuevo diseño: origen, 4 pasos y el total abajo.
// productos: todo el catálogo (los inactivos se ven en "Elegir del catálogo", pero no se pueden elegir);
// clientes: del emprendimiento. onGuardar recibe los datos ya validados por Zod.
// clienteInicialId (desde la ficha del cliente): arranca con ese cliente elegido.
// Lo devuelve en partes (formulario, pie con el total y diálogos) para que la pantalla los ponga en su tarjeta.
export default function FormularioPedido({ productos, clientes, clienteInicialId = null, modalidades, onGuardar }) {
  const clienteInicial = clientes.find((c) => c.id === clienteInicialId) ?? null;
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  // Con un cliente que llega elegido, la búsqueda arranca con su nombre: así se ve cuál es aunque haya muchos.
  const [busquedaCliente, setBusquedaCliente] = useState(clienteInicial?.nombre ?? "");
  // Cliente que ya tenía el WhatsApp cargado en "Cliente nuevo" (backend respondió 409): respaldo por si la lista
  // de clientes quedó vieja.
  const [duplicado, setDuplicado] = useState(null);
  // #197: el WhatsApp de "Cliente nuevo" ya es de un cliente guardado. Si el nombre escrito es el suyo, se elige solo
  // y se avisa (elegidoPorWhatsapp); si es otro, se pregunta antes de seguir (coincidencia), para no cargarle el
  // pedido (y lo que debe) a otra persona.
  const [coincidencia, setCoincidencia] = useState(null);
  const [elegidoPorWhatsapp, setElegidoPorWhatsapp] = useState(null);
  const esEscritorio = useMediaQuery("(min-width: 64rem)");
  const [fechaInicial, horaInicial] = fechaSugerida();

  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    setFocus,
    formState: { errors, isValid, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaPedido),
    mode: "onTouched",
    defaultValues: {
      modoCliente: clientes.length ? "existente" : "nuevo",
      clienteId: clienteInicial?.id ?? "",
      clienteNombre: "",
      clienteTelefono: "",
      items: [],
      modalidadEntrega: modalidades.length === 1 ? modalidades[0] : undefined,
      fecha: fechaInicial,
      hora: horaInicial,
      direccion: "",
      observaciones: "",
      origen: "manual",
      cobro: "pendiente",
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items", keyName: "clave" });
  const registroNombre = register("clienteNombre");
  const registroTelefono = register("clienteTelefono");
  const [modoCliente, clienteId, clienteNombre, clienteTelefono, items, modalidadEntrega, fecha, hora, cobro] = useWatch({
    control,
    name: ["modoCliente", "clienteId", "clienteNombre", "clienteTelefono", "items", "modalidadEntrega", "fecha", "hora", "cobro"],
  });
  // La pregunta sigue en pie mientras el número sea ese; el aviso, mientras siga elegido ese cliente.
  const coincidenciaVigente =
    modoCliente === "nuevo" && coincidencia && soloDigitos(clienteTelefono ?? "") === soloDigitos(coincidencia.telefono) ? coincidencia : null;
  const avisoElegido = modoCliente === "existente" && elegidoPorWhatsapp?.id === clienteId ? elegidoPorWhatsapp : null;
  const nombreEscrito = (clienteNombre ?? "").trim();

  // Variante → { producto, variante, precio, stock } para mostrar cada fila y calcular el total (#57).
  const porVariante = Object.fromEntries(
    productos.flatMap((p) =>
      p.variantes.map((v) => [
        v.id,
        { producto: p.nombre, imagen: p.imagen, variante: p.tieneVariantes ? v.nombreVariante : null, precio: v.precio, stock: v.stockDisponible, aPedido: v.controlaStock === false },
      ]),
    ),
  );
  const total = items.reduce((suma, i) => suma + (porVariante[i.varianteId]?.precio ?? 0) * (Number.isFinite(i.cantidad) ? i.cantidad : 0), 0);
  const unidades = items.reduce((suma, i) => suma + (Number.isFinite(i.cantidad) ? i.cantidad : 0), 0);

  // Lo que falta para poder guardar, en palabras (el botón queda deshabilitado hasta completarlo).
  const falta = [
    modoCliente === "existente" && !clienteId && "Elegí el cliente",
    modoCliente === "nuevo" && ((clienteNombre ?? "").trim().length < 2 || !telefonoCompleto(clienteTelefono)) && "Completá el nombre y el WhatsApp del cliente",
    coincidenciaVigente && `Confirmá si el pedido es de ${coincidenciaVigente.nombre}`,
    items.length === 0 && "Agregá al menos un producto",
    !modalidadEntrega && "Elegí cómo se entrega",
    (!fecha || !hora) && "Indicá el día y el horario",
  ].filter(Boolean);

  function agregar({ varianteId, cantidad }) {
    const indice = items.findIndex((i) => i.varianteId === varianteId);
    if (indice >= 0) {
      setValue(`items.${indice}.cantidad`, Math.min(items[indice].cantidad + cantidad, CANTIDAD_MAXIMA), { shouldValidate: true });
    } else {
      append({ varianteId, cantidad });
    }
    setSelectorAbierto(false);
  }

  const cambiarCantidad = (indice, delta) =>
    setValue(`items.${indice}.cantidad`, Math.max(1, (items[indice].cantidad || 0) + delta), { shouldValidate: true, shouldDirty: true });

  async function enviar(datos) {
    let aGuardar = datos;
    // Por si se guarda sin salir del campo del WhatsApp (con Enter): el mismo control que al salir (#197).
    if (datos.modoCliente === "nuevo") {
      const existente = clienteConEseWhatsapp(datos.clienteTelefono);
      if (existente && !esElMismoNombre(datos.clienteNombre, existente.nombre)) {
        setCoincidencia(existente);
        return;
      }
      if (existente) {
        usarCliente(existente);
        aGuardar = { ...datos, modoCliente: "existente", clienteId: existente.id };
      }
    }
    try {
      await onGuardar(aGuardar);
    } catch (error) {
      if (error.name === "ClienteDuplicado" && error.existente) {
        setDuplicado(error.existente); // se ofrece cargar el pedido a su nombre
        return;
      }
      // 400 de backend: cada mensaje en su campo; lo de los productos va arriba (#166).
      mostrarErrorEnFormulario(error, setError, { deliveryMode: "modalidadEntrega", expectedDate: "fecha", address: "direccion", notes: "observaciones" });
    }
  }

  // Cliente guardado con exactamente esos dígitos de WhatsApp, o null.
  function clienteConEseWhatsapp(telefono) {
    const digitos = soloDigitos(telefono ?? "");
    if (digitos.length < 8) return null;
    return clientes.find((c) => soloDigitos(c.telefono) === digitos) ?? null;
  }

  // Pasa a "Cliente guardado" con ese cliente elegido (y avisa que se eligió por el WhatsApp).
  function usarCliente(cliente) {
    setCoincidencia(null);
    setDuplicado(null);
    setValue("modoCliente", "existente", { shouldValidate: true });
    setValue("clienteId", cliente.id, { shouldValidate: true });
    setBusquedaCliente(cliente.telefono);
    setElegidoPorWhatsapp(cliente);
  }

  // "Usar a X" del diálogo del 409: guarda el pedido con el cliente que ya tenía ese WhatsApp, sin crear otro.
  function usarExistente() {
    const cliente = duplicado;
    usarCliente(cliente);
    handleSubmit((datos) => enviar({ ...datos, modoCliente: "existente", clienteId: cliente.id }))();
  }

  // Al salir del nombre o del WhatsApp de "Cliente nuevo" (#197): si el número ya es de un cliente guardado y el
  // nombre escrito es el suyo, se elige solo; si el nombre es otro, o todavía no hay nombre, se pregunta.
  // Si la lista quedó vieja, el 409 de backend sigue cubriendo el caso con el diálogo de abajo.
  function revisarWhatsapp() {
    const existente = clienteConEseWhatsapp(getValues("clienteTelefono"));
    if (!existente) {
      setCoincidencia(null);
      return;
    }
    if (esElMismoNombre(getValues("clienteNombre"), existente.nombre)) usarCliente(existente);
    else setCoincidencia(existente);
  }

  // "No, cambiar el número": vuelve a "Cliente nuevo" con el foco en el WhatsApp. La pregunta queda a la vista (y el
  // botón de guardar frenado) hasta que el número cambie: ese número ya es de otra persona.
  function cambiarNumero() {
    setCoincidencia(coincidencia ?? elegidoPorWhatsapp);
    setElegidoPorWhatsapp(null);
    setValue("modoCliente", "nuevo", { shouldValidate: true });
    setValue("clienteId", "", { shouldValidate: true });
    setTimeout(() => setFocus("clienteTelefono"), 0); // después de que vuelva a aparecer el campo
  }

  function revisarTelefono() {
    setDuplicado(null);
    setFocus("clienteTelefono");
  }

  // Busca por nombre (sin tildes) o por teléfono, comparando solo los dígitos: "11 4567" encuentra "5491145678901".
  const texto = normalizar(busquedaCliente.trim());
  const digitosBuscados = soloDigitos(busquedaCliente);
  const clientesVisibles = clientes
    .filter((c) => !texto || normalizar(c.nombre).includes(texto) || (digitosBuscados && soloDigitos(c.telefono).includes(digitosBuscados)))
    .slice(0, 6);
  const seccion = "flex flex-col gap-4";

  return (
    <>
      <form id="formulario-pedido" onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-8">
        {/* Origen del pedido (#71): por dónde llegó */}
        <div role="radiogroup" aria-labelledby="origen-titulo" className="flex flex-col gap-2">
          <p id="origen-titulo" className="text-sm font-semibold">
            Origen del pedido
          </p>
          <div className="grid grid-cols-3 gap-2">
            {ORIGENES_FORMULARIO.map(([valor, etiqueta]) => (
              <label key={valor} className={opcionOscura}>
                <input type="radio" value={valor} className="sr-only" {...register("origen")} />
                {etiqueta}
              </label>
            ))}
          </div>
        </div>

        {/* 1. Cliente: búsqueda o alta rápida */}
        <section className={seccion} data-recorrido="pedido-cliente">
          <h2 className="text-lg font-semibold">1. Datos del cliente</h2>
          <div role="radiogroup" aria-label="Tipo de cliente" className="grid grid-cols-2 gap-2">
            {[
              ["existente", "Cliente guardado"],
              ["nuevo", "Cliente nuevo"],
            ].map(([valor, etiqueta]) => (
              <label key={valor} className={opcionOscura}>
                <input type="radio" value={valor} className="sr-only" {...register("modoCliente")} />
                {etiqueta}
              </label>
            ))}
          </div>

          {modoCliente === "existente" ? (
            <div className="flex flex-col gap-2">
              {avisoElegido && (
                <div role="status" className="flex flex-col gap-1 rounded-control bg-exito-suave p-3 text-sm text-exito-texto sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                  <p className="flex items-start gap-2">
                    <Icono nombre="check" className="mt-0.5 size-4 shrink-0" />
                    <span>
                      Ya tenías a <strong>{avisoElegido.nombre}</strong> con ese WhatsApp: el pedido va a su nombre.
                    </span>
                  </p>
                  <Boton variante="texto" className="shrink-0 self-start sm:self-auto" onClick={cambiarNumero}>
                    No es {avisoElegido.nombre.split(" ")[0]}
                  </Boton>
                </div>
              )}
              <label htmlFor="buscar-cliente" className="sr-only">
                Buscar cliente
              </label>
              <CampoTexto
                id="buscar-cliente"
                type="search"
                placeholder="Buscá por nombre o teléfono"
                value={busquedaCliente}
                onChange={(e) => setBusquedaCliente(e.target.value)}
              />
              {clientesVisibles.length === 0 ? (
                <p className="text-sm text-texto-suave">No encontramos ese cliente. Cargalo como “Cliente nuevo”.</p>
              ) : (
                <div role="radiogroup" aria-label="Clientes" className="flex flex-col gap-2">
                  {clientesVisibles.map((c) => (
                    <label
                      key={c.id}
                      className="flex min-h-tactil cursor-pointer items-center gap-3 rounded-control border border-borde px-4 has-checked:border-primario"
                    >
                      <input type="radio" value={c.id} className="size-5 accent-primario" {...register("clienteId")} />
                      <span className="flex flex-col text-sm">
                        <span className="font-medium">{c.nombre}</span>
                        {c.telefono && <span className="text-xs text-texto-suave">{c.telefono}</span>}
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {errors.clienteId && <p className="text-xs text-error">{errors.clienteId.message}</p>}
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <CampoFormulario
                id="cliente-nombre"
                etiqueta="Nombre del cliente"
                autoComplete="off"
                error={errors.clienteNombre?.message}
                {...registroNombre}
                onBlur={(evento) => {
                  registroNombre.onBlur(evento);
                  revisarWhatsapp();
                }}
              />
              <CampoFormulario
                id="cliente-telefono"
                etiqueta="Número de WhatsApp"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="Ej.: +54 9 11 4567-8901"
                ayuda="Con código de país y de área, para poder escribirle."
                error={errors.clienteTelefono?.message}
                {...registroTelefono}
                onBlur={(evento) => {
                  registroTelefono.onBlur(evento);
                  revisarWhatsapp();
                }}
              />
              {coincidenciaVigente && (
                <div role="status" className="flex flex-col gap-3 rounded-control border border-alerta bg-alerta-suave p-4 text-sm text-alerta-texto lg:col-span-2">
                  <p className="flex items-start gap-2">
                    <Icono nombre="alerta" className="mt-0.5 size-4 shrink-0" />
                    <span>
                      Ese WhatsApp ya es de <strong>{coincidenciaVigente.nombre}</strong>.{" "}
                      {nombreEscrito
                        ? `Escribiste “${nombreEscrito}”: ¿el pedido es para ${coincidenciaVigente.nombre}?`
                        : `¿El pedido es para ${coincidenciaVigente.nombre}?`}
                    </span>
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Boton className="sm:flex-1" onClick={() => usarCliente(coincidenciaVigente)}>
                      Sí, es de {coincidenciaVigente.nombre}
                    </Boton>
                    <Boton variante="secundario" className="sm:flex-1" onClick={cambiarNumero}>
                      No, cambiar el número
                    </Boton>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 2. Productos (#53, #57): tabla en desktop, tarjetas en el celular */}
        <section className={seccion}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">2. Productos</h2>
            <Boton variante="exito" onClick={() => setSelectorAbierto(true)}>
              <Icono nombre="mas" className="size-4" />
              Elegir del catálogo
            </Boton>
          </div>

          {fields.length === 0 ? (
            <p className="rounded-control border border-dashed border-borde p-4 text-center text-sm text-texto-suave">
              Aún no hay productos en este pedido. Elegilos del catálogo.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {/* Títulos de las columnas, solo en desktop. Cada control ya tiene su propia etiqueta. */}
              <div aria-hidden="true" className={`hidden gap-x-3 px-4 text-xs font-semibold uppercase tracking-wide text-texto-suave lg:grid ${columnasTabla}`}>
                <span>Producto / variante</span>
                <span>Cant.</span>
                <span>Precio unit.</span>
                <span className="text-right">Subtotal</span>
              </div>
              <ul className="flex flex-col gap-2">
                {fields.map((campo, indice) => {
                  const info = porVariante[campo.varianteId];
                  const cantidad = items[indice]?.cantidad;
                  const supera = !info.aPedido && Number.isFinite(cantidad) && cantidad > info.stock;
                  const conError = Boolean(errors.items?.[indice]?.cantidad);
                  const disponibilidad = info.aPedido ? "A pedido" : supera ? `Quedan ${info.stock}` : "En stock";
                  return (
                    <li
                      key={campo.clave}
                      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3 rounded-control bg-primario-suave p-3 lg:gap-x-3 lg:px-4 ${columnasTabla}`}
                    >
                      <div className="flex min-w-0 items-center gap-3 lg:col-start-1 lg:row-start-1">
                        {/* Miniatura de 48 × 48 del UI Kit (#125), con la foto del producto si tiene */}
                        <MiniaturaProducto imagen={info.imagen} />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-semibold">{info.producto}</span>
                          <span className={`text-xs ${supera ? "text-alerta-texto" : "text-texto-suave"}`}>
                            {[info.variante, disponibilidad].filter(Boolean).join(" · ")}
                            {/* En el celular el precio unitario va acá; en desktop tiene su columna. */}
                            <span className="lg:hidden"> · {formatearMoneda(info.precio)} c/u</span>
                          </span>
                        </span>
                      </div>
                      {/* Quitar: arriba a la derecha en el celular, última columna en desktop */}
                      <button
                        type="button"
                        onClick={() => remove(indice)}
                        aria-label={`Quitar ${info.producto}`}
                        className="col-start-2 row-start-1 flex size-tactil items-center justify-center rounded-control text-texto-suave hover:bg-borde hover:text-error focus-visible:outline-2 focus-visible:outline-primario lg:col-start-5"
                      >
                        <Icono nombre="cerrar" />
                      </button>
                      {/* Cantidad, precio y subtotal: abajo en el celular. En desktop, `lg:contents` hace que este div
                          "desaparezca" y sus hijos ocupen cada uno su columna de la tabla. */}
                      <div className="col-span-2 flex items-center justify-between gap-3 lg:contents">
                        {/* Contador del UI Kit (40 px, el mismo del catálogo): − cantidad + */}
                        <div
                          className={`flex h-10 w-fit shrink-0 items-center overflow-hidden rounded-control border bg-superficie lg:col-start-2 lg:row-start-1 ${conError ? "border-error" : "border-borde"}`}
                        >
                          <button type="button" aria-label={`Restar uno a ${info.producto}`} onClick={() => cambiarCantidad(indice, -1)} className={botonContador}>
                            <Icono nombre="menos" className="size-4" />
                          </button>
                          <label htmlFor={`cantidad-${indice}`} className="sr-only">
                            Cantidad de {info.producto}
                          </label>
                          <input
                            id={`cantidad-${indice}`}
                            type="number"
                            inputMode="numeric"
                            min="1"
                            step="1"
                            aria-invalid={conError || undefined}
                            className="h-full w-14 border-x border-borde bg-transparent text-center text-base tabular-nums [appearance:textfield] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primario [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            {...register(`items.${indice}.cantidad`, { valueAsNumber: true })}
                          />
                          <button type="button" aria-label={`Sumar uno a ${info.producto}`} onClick={() => cambiarCantidad(indice, 1)} className={botonContador}>
                            <Icono nombre="mas" className="size-4" />
                          </button>
                        </div>
                        <span className="hidden text-sm tabular-nums lg:col-start-3 lg:row-start-1 lg:block">{formatearMoneda(info.precio)}</span>
                        <span className="font-semibold tabular-nums lg:col-start-4 lg:row-start-1 lg:text-right">
                          {formatearMoneda(info.precio * (Number.isFinite(cantidad) ? cantidad : 0))}
                        </span>
                      </div>
                      {conError && <p className="col-span-2 text-xs text-error lg:col-span-5">{errors.items[indice].cantidad.message}</p>}
                      {/* Disponibilidad al armar el pedido (semana 5): avisa, no bloquea; el stock se descuenta al confirmar */}
                      {supera && (
                        <p className="col-span-2 text-xs text-alerta-texto lg:col-span-5">Hay {info.stock} disponibles. Vas a poder prepararlo cuando repongas.</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {errors.items?.root && <p className="text-xs text-error">{errors.items.root.message}</p>}
        </section>

        {/* 3. Entrega o retiro (§3: tipo y fecha obligatorios, observaciones opcional) */}
        <section className={seccion}>
          <h2 className="text-lg font-semibold">3. Entrega o retiro</h2>
          <div role="radiogroup" aria-label="Cómo se entrega" className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              {modalidades.map((m) => (
                <label key={m} className={`${opcionSuave} ${colorEntrega}`}>
                  <input type="radio" value={m} className="sr-only" {...register("modalidadEntrega")} />
                  <Icono nombre="check" className="hidden size-4 group-has-checked:block" />
                  {MODALIDADES[m].etiqueta}
                </label>
              ))}
            </div>
            {errors.modalidadEntrega && <p className="text-xs text-error">{errors.modalidadEntrega.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <CampoFormulario id="fecha" etiqueta="Fecha" type="date" error={errors.fecha?.message} {...register("fecha")} />
            <CampoFormulario id="hora" etiqueta="Horario" type="time" error={errors.hora?.message} {...register("hora")} />
          </div>
          {modalidadEntrega === "envio" && (
            <CampoFormulario
              id="direccion"
              etiqueta="Dirección de entrega"
              placeholder="Calle, número, piso y localidad"
              ayuda="Si todavía no la tenés, la podés completar después: el pedido va a quedar con “Información faltante”."
              autoComplete="street-address"
              error={errors.direccion?.message}
              {...register("direccion")}
            />
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="observaciones" className="text-sm font-medium">
              Observaciones <span className="font-normal text-texto-suave">(opcional)</span>
            </label>
            <CampoTexto id="observaciones" multilinea rows={2} placeholder="Ej.: tocar timbre B, sin cebolla…" conError={Boolean(errors.observaciones)} {...register("observaciones")} />
            {errors.observaciones && <p className="text-xs text-error">{errors.observaciones.message}</p>}
          </div>
        </section>

        {/* 4. Estado del pago (#55) */}
        <section className={seccion}>
          <h2 className="text-lg font-semibold">4. Estado del pago</h2>
          <div role="radiogroup" aria-label="Estado del pago" className="grid grid-cols-2 gap-2">
            {["pendiente", "pagado"].map((valor) => (
              <label key={valor} className={`${opcionSuave} ${colorCobro[valor]}`}>
                <input type="radio" value={valor} className="sr-only" {...register("cobro")} />
                <Icono nombre="check" className="hidden size-4 group-has-checked:block" />
                {COBRO[valor].etiqueta}
              </label>
            ))}
          </div>
        </section>

        {errors.root && (
          <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
            {errors.root.message}
          </p>
        )}
      </form>

      {/* Total del pedido: pegado abajo mientras se completa (en el celular, arriba de la barra de navegación) */}
      <div className="sticky bottom-20 z-10 -mx-4 -mb-4 flex flex-col gap-3 rounded-b-tarjeta border-t border-borde bg-superficie px-4 py-4 shadow-[0_-8px_16px_-12px_rgb(0_0_0/0.25)] sm:-mx-6 sm:-mb-6 sm:px-6 lg:bottom-0 lg:-mx-7 lg:-mb-7 lg:px-7">
        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-col">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Total del pedido</p>
            <p className="text-sm text-texto-suave">
              {pluralizar(unidades, "unidad", "unidades")} · {COBRO[cobro].etiqueta}
            </p>
          </div>
          <p className="text-xl font-bold tabular-nums lg:text-3xl">{formatearMoneda(total)}</p>
        </div>
        {falta.length > 0 && <p className="text-xs text-texto-suave">Para crear el pedido: {falta.join(" · ")}.</p>}
        <div className="flex items-center gap-3">
          <Link href="/pedidos" className={clasesBoton({ variante: "secundario" })}>
            Cancelar
          </Link>
          <p className="hidden flex-1 text-center text-xs text-texto-suave lg:block">Se agregará a Recibidos</p>
          {/* Frenado también mientras falta confirmar de quién es el pedido (#197): ver revisarWhatsapp. */}
          <Boton type="submit" form="formulario-pedido" className="flex-1 lg:flex-none" disabled={!isValid || isSubmitting || Boolean(coincidenciaVigente)}>
            {isSubmitting ? "Creando…" : "Crear pedido"}
          </Boton>
        </div>
      </div>

      <Dialogo
        titulo="Elegir del catálogo"
        antetitulo="Agregar a un pedido"
        descripcion="Elegí la variante y la cantidad."
        variante={esEscritorio ? "centro" : "inferior"}
        abierto={selectorAbierto}
        onCerrar={() => setSelectorAbierto(false)}
      >
        {/* key: cada vez que se abre, arranca desde la lista. yaElegidas: para no sumar más que el stock. */}
        {selectorAbierto && (
          <SelectorProducto
            key={String(selectorAbierto)}
            productos={productos}
            yaElegidas={Object.fromEntries(items.map((i) => [i.varianteId, Number.isFinite(i.cantidad) ? i.cantidad : 0]))}
            onAgregar={agregar}
          />
        )}
      </Dialogo>

      {/* El WhatsApp de "Cliente nuevo" ya es de un cliente guardado (409 de backend): se ofrece usarlo */}
      <Dialogo titulo="Ese WhatsApp ya está guardado" abierto={Boolean(duplicado)} onCerrar={() => setDuplicado(null)}>
        {duplicado && (
          <div className="flex flex-col gap-4">
            <p>
              Es el número de <strong>{duplicado.nombre}</strong> ({duplicado.telefono}). ¿Cargamos el pedido a su nombre?
            </p>
            <div className="flex flex-col gap-3 sm:flex-row-reverse">
              <Boton className="sm:flex-1" onClick={usarExistente}>
                Usar a {duplicado.nombre}
              </Boton>
              <Boton variante="secundario" className="sm:flex-1" onClick={revisarTelefono}>
                Revisar el número
              </Boton>
            </div>
          </div>
        )}
      </Dialogo>
    </>
  );
}
