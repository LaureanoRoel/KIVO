"use client";

import { useId, useState } from "react";
import CampoTexto from "@/components/atomos/CampoTexto";
import { anotarElegido, clientesDePedidos, leerElegidos, ordenarRecientes } from "@/features/pedidos/clientesRecientes";
import { formatearDia, iniciales, pluralizar } from "@/lib/formato";

const LIMITE = 5;
const normalizar = (texto) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Buscador del tablero de Pedidos ("Buscá por número o cliente") con un desplegable de clientes: al tocarlo, los
// más recientes (primero los que más elegís acá); al escribir, los que coinciden. Elegir uno escribe su nombre en
// el buscador y el tablero queda filtrado por ese cliente. Buscar por número sigue igual (se escribe y listo).
// Es un "combobox" (patrón de ARIA): flechas para recorrer, Enter para elegir, Escape para cerrar, y el lector de
// pantalla anuncia la opción marcada (aria-activedescendant).
export default function BuscadorPedidos({ emprendimientoId, pedidos, valor, onCambiar }) {
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const [elegidos, setElegidos] = useState({});
  const idLista = useId();

  const texto = normalizar(valor.trim());
  const clientes = ordenarRecientes(clientesDePedidos(pedidos), elegidos);
  const opciones = (texto ? clientes.filter((c) => normalizar(c.nombre).includes(texto)) : clientes).slice(0, LIMITE);
  // Si lo escrito ya es justo ese cliente (por ejemplo, recién elegido), la lista no hace falta.
  const visible = abierto && opciones.length > 0 && !(opciones.length === 1 && normalizar(opciones[0].nombre) === texto);

  function abrir() {
    setElegidos(leerElegidos(emprendimientoId));
    setAbierto(true);
    setActivo(-1);
  }

  function elegir(cliente) {
    anotarElegido(emprendimientoId, cliente.clave);
    onCambiar(cliente.nombre);
    setAbierto(false);
    setActivo(-1);
  }

  function alTeclado(evento) {
    if (evento.key === "Escape") return setAbierto(false);
    if (evento.key === "ArrowDown") {
      evento.preventDefault();
      if (!abierto) abrir();
      setActivo((indice) => Math.min(opciones.length - 1, indice + 1));
    } else if (evento.key === "ArrowUp") {
      evento.preventDefault();
      setActivo((indice) => Math.max(-1, indice - 1));
    } else if (evento.key === "Enter" && visible && activo >= 0) {
      evento.preventDefault();
      elegir(opciones[activo]);
    }
  }

  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor="buscar-pedido" className="sr-only">
        Buscar pedido por cliente, producto o número
      </label>
      <CampoTexto
        id="buscar-pedido"
        type="search"
        placeholder="Buscar cliente, producto o pedido…"
        autoComplete="off"
        role="combobox"
        aria-expanded={visible}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={visible && activo >= 0 ? `${idLista}-${activo}` : undefined}
        value={valor}
        onChange={(evento) => {
          onCambiar(evento.target.value);
          if (!abierto) abrir();
          setActivo(-1);
        }}
        onFocus={abrir}
        onClick={() => !abierto && abrir()}
        onBlur={() => setAbierto(false)}
        onKeyDown={alTeclado}
      />
      {visible && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 rounded-tarjeta border border-borde bg-superficie p-2 shadow-lg">
          <p className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wide text-texto-suave uppercase" aria-hidden="true">
            {texto ? "Clientes" : "Clientes recientes"}
          </p>
          <ul id={idLista} role="listbox" aria-label={texto ? "Clientes que coinciden" : "Clientes recientes"} className="flex flex-col">
            {opciones.map((cliente, i) => (
              // onMouseDown evita que el campo pierda el foco (si no, la lista se cerraría antes del clic).
              <li
                key={cliente.clave}
                id={`${idLista}-${i}`}
                role="option"
                aria-selected={i === activo}
                onMouseDown={(evento) => evento.preventDefault()}
                onClick={() => elegir(cliente)}
                onMouseEnter={() => setActivo(i)}
                className={`flex min-h-tactil cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 ${i === activo ? "bg-fondo" : ""}`}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primario-suave text-xs font-semibold" aria-hidden="true">
                  {iniciales(cliente.nombre)}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{cliente.nombre}</span>
                  <span className="text-xs text-texto-suave">
                    {pluralizar(cliente.pedidos, "pedido")} · último: {formatearDia(cliente.ultimo)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
