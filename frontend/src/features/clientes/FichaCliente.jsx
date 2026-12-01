"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import CampoTexto from "@/components/atomos/CampoTexto";
import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import { esquemaCliente } from "@/features/clientes/esquemas";
import { InsigniaCobro, InsigniaEstado } from "@/features/pedidos/Insignias";
import { linkWhatsapp } from "@/features/pedidos/presentacion";
import { mostrarErrorEnFormulario } from "@/lib/erroresDeFormulario";
import { formatearDia, formatearMoneda, pluralizar } from "@/lib/formato";

const esquemaNotas = esquemaCliente.pick({ notas: true });
const titulito = "text-xs font-semibold uppercase tracking-wide text-texto-suave";
const PEDIDOS_A_LA_VISTA = 5;

// Observaciones que se escriben desde la ficha, sin abrir "Editar datos" (PATCH /api/clients/:id).
function FormularioNotas({ cliente, onGuardar }) {
  const id = useId();
  const [guardada, setGuardada] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(esquemaNotas), mode: "onTouched", defaultValues: { notas: cliente.notas ?? "" } });

  // Si las observaciones cambian desde "Editar datos", el campo se pone al día.
  useEffect(() => {
    reset({ notas: cliente.notas ?? "" });
  }, [cliente.notas, reset]);

  async function enviar({ notas }) {
    try {
      await onGuardar(notas);
      reset({ notas });
      setGuardada(true);
    } catch (error) {
      mostrarErrorEnFormulario(error, setError, { notes: "notas" });
    }
  }

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-2">
      <label htmlFor={`${id}-notas`} className={titulito}>
        Observaciones
      </label>
      <CampoTexto
        id={`${id}-notas`}
        multilinea
        rows={3}
        placeholder="Agregá una observación básica…"
        conError={Boolean(errors.notas)}
        {...register("notas", { onChange: () => setGuardada(false) })}
      />
      {errors.notas && <p className="text-xs text-error">{errors.notas.message}</p>}
      {errors.root && (
        <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
          {errors.root.message}
        </p>
      )}
      {/* Siempre presente (vacío al principio) para que el lector de pantalla anuncie el cambio. */}
      <p role="status" className={guardada ? "text-xs font-semibold text-exito-texto" : ""}>
        {guardada ? "Guardamos la observación." : ""}
      </p>
      {isDirty && (
        <Boton type="submit" variante="secundario" disabled={isSubmitting} className="self-start">
          {isSubmitting ? "Guardando…" : "Guardar observación"}
        </Boton>
      )}
    </form>
  );
}

const botonEditar = (onEditar) => (
  <Boton variante="secundario" onClick={onEditar} className="shrink-0">
    <Icono nombre="editar" className="size-4" />
    Editar datos
  </Boton>
);

// Lo que importa de un vistazo: cuántos pedidos tiene y si debe algo.
const resumen = (fila) => (
  <div className="flex flex-wrap gap-1.5">
    <Insignia icono="pedidos">{fila.pedidos ? pluralizar(fila.pedidos, "pedido") : "Sin pedidos"}</Insignia>
    {fila.debe > 0 ? (
      <Insignia tono="alerta" icono="reloj">
        Debe {formatearMoneda(fila.debe)}
      </Insignia>
    ) : (
      fila.pedidos > 0 && (
        <Insignia tono="exito" icono="check">
          Al día
        </Insignia>
      )
    )}
  </div>
);

// Ficha del cliente (nuevo diseño): sus datos, observaciones, sus pedidos y "Crear pedido" para esa persona.
// En desktop va al costado de la lista; en pantallas más chicas, adentro de un diálogo, que ya muestra el nombre
// (conEncabezado = false).
export default function FichaCliente({ fila, pedidos, aviso, conEncabezado = true, onEditar, onGuardarNotas }) {
  const { cliente } = fila;
  const idPedidos = useId();
  const primerNombre = cliente.nombre.trim().split(/\s+/)[0];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        {conEncabezado ? (
          <>
            {/* Como en el diseño: "Ficha del cliente" y "Editar datos" en un renglón, y el nombre abajo, a todo el ancho */}
            <div className="flex items-center justify-between gap-3">
              <p className={titulito}>Ficha del cliente</p>
              {botonEditar(onEditar)}
            </div>
            <h2 className="text-2xl font-semibold break-words">{cliente.nombre}</h2>
            {resumen(fila)}
          </>
        ) : (
          // En el diálogo el nombre ya está arriba: "Editar datos" va al lado del resumen.
          <div className="flex flex-wrap items-center justify-between gap-3">
            {resumen(fila)}
            {botonEditar(onEditar)}
          </div>
        )}
        <p role="status" className={aviso ? "rounded-control bg-exito-suave p-3 text-sm text-exito-texto" : ""}>
          {aviso ?? ""}
        </p>
        {cliente.telefono ? (
          <a
            href={linkWhatsapp(cliente.telefono)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Escribirle por WhatsApp a ${cliente.nombre}`}
            className={clasesBoton({ variante: "exito", anchoCompleto: true })}
          >
            <Icono nombre="whatsapp" className="size-4" />
            WhatsApp
          </a>
        ) : (
          <p className={`${clasesBoton({ variante: "secundario", anchoCompleto: true })} pointer-events-none`}>Sin teléfono</p>
        )}
      </div>

      <dl className="flex flex-col gap-4 border-t border-borde pt-4">
        <div className="flex flex-col gap-1">
          <dt className={titulito}>WhatsApp / teléfono</dt>
          <dd className="text-sm">{cliente.telefono || "Sin teléfono guardado"}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className={titulito}>Dirección (si corresponde)</dt>
          <dd className="text-sm">{cliente.direccion?.trim() || "Sin dirección guardada"}</dd>
        </div>
      </dl>

      <FormularioNotas cliente={cliente} onGuardar={onGuardarNotas} />

      <section aria-labelledby={idPedidos} className="flex flex-col gap-2 border-t border-borde pt-4">
        <h3 id={idPedidos} className="text-lg font-semibold">
          Pedidos de {primerNombre}
        </h3>
        {pedidos.length === 0 ? (
          <p className="text-sm text-texto-suave">Todavía no tiene pedidos asociados.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {pedidos.slice(0, PEDIDOS_A_LA_VISTA).map((p) => (
              <li key={p.id}>
                <Link
                  href={`/pedidos?pedido=${p.id}`}
                  className="flex min-h-tactil flex-col gap-1.5 rounded-control px-3 py-2 hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario"
                >
                  <span className="flex items-baseline justify-between gap-3 text-sm">
                    <span>
                      <span className="font-semibold">#{p.numero}</span>
                      <span className="text-texto-suave"> · {formatearDia(p.createdAt)}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatearMoneda(p.total)}</span>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    <InsigniaEstado estado={p.estado} />
                    {p.estado !== "cancelado" && <InsigniaCobro estadoCobro={p.estadoCobro} />}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {pedidos.length > PEDIDOS_A_LA_VISTA && (
          <Link
            href={`/pedidos?buscar=${encodeURIComponent(cliente.nombre)}`}
            className="inline-flex min-h-tactil items-center gap-1 self-start text-sm font-semibold underline underline-offset-4"
          >
            Ver los {pedidos.length} pedidos
            <Icono nombre="flechaDerecha" className="size-4" />
          </Link>
        )}
      </section>

      <div className="flex flex-col gap-2">
        <Link href={`/pedidos/nuevo?cliente=${cliente.id}`} className={clasesBoton({ variante: "acento", anchoCompleto: true })}>
          <Icono nombre="mas" className="size-4" />
          Crear pedido
        </Link>
        <p className="text-center text-xs text-texto-suave">Los nuevos pedidos se vincularán a este cliente.</p>
      </div>
    </div>
  );
}
