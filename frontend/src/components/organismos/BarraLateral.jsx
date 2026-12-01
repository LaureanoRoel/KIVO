import Link from "next/link";
import Icono from "@/components/atomos/Icono";

// bajo: (variante propia de globals.css) en ventanas bajas la fila baja a 40 px para que todo entre.
const fila = "flex min-h-tactil items-center gap-3 rounded-control px-3 text-[15px] bajo:min-h-10";

// Un ítem del menú. Activo: fondo rosa (acento) con texto oscuro y en semibold, como en los diseños de Yamila.
// El semibold ayuda a quien no distingue bien el rosa del fondo.
// - contador: número a la derecha (ej. los Recibidos de "Pedidos"); ayudaContador lo explica al lector de pantalla.
// - insignia: palabra en una pastilla (ej. "Nuevo" en Asistente IA).
// - deshabilitado: todavía no existe (ej. WhatsApp): se ve en gris, pero no es un link. El lector de pantalla y el
//   cartelito del mouse (title) dicen que todavía no está disponible.
// - onClick: no navega, hace algo (ej. "Ayuda" abre el recorrido guiado): es un botón con el mismo aspecto.
// - recorrido: el nombre con el que lo enmarca el recorrido guiado (data-recorrido).
function ItemNavegacion({ item, rutaActual }) {
  if (item.onClick) {
    return (
      <button
        type="button"
        onClick={item.onClick}
        data-recorrido={item.recorrido}
        className={`${fila} w-full text-left text-texto hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario`}
      >
        <Icono nombre={item.icono} />
        <span className="flex-1">{item.etiqueta}</span>
      </button>
    );
  }
  if (item.deshabilitado) {
    return (
      <span className={`${fila} text-texto-suave`} title="Todavía no está disponible">
        <Icono nombre={item.icono} />
        <span className="flex-1">{item.etiqueta}</span>
        <span className="sr-only">: todavía no está disponible</span>
      </span>
    );
  }
  const activo = rutaActual.startsWith(item.href);
  const estado = activo ? "bg-acento font-semibold text-texto" : "text-texto hover:bg-white/60";
  return (
    <Link
      href={item.href}
      aria-current={activo ? "page" : undefined}
      className={`${fila} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario ${estado}`}
    >
      <Icono nombre={item.icono} />
      <span className="flex-1">{item.etiqueta}</span>
      {item.contador > 0 && (
        <span className="flex min-w-6 items-center justify-center rounded-full bg-primario px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums">
          {item.contador > 99 ? "99+" : item.contador}
          {item.ayudaContador && <span className="sr-only"> {item.ayudaContador}</span>}
        </span>
      )}
      {item.insignia && (
        <span className="rounded-full bg-lila-fuerte px-2 py-0.5 text-[10px] font-semibold tracking-wider text-white uppercase">{item.insignia}</span>
      )}
    </Link>
  );
}

// Navegación desktop (#20; nuevo diseño): fija a la izquierda, visible desde lg, sobre el gris rosado de la barra.
// Arriba la marca (encabezado), después los grupos de módulos, cada uno con su título ("Mi espacio de ventas",
// "Conectá con tus clientes"); abajo, un recuadro opcional (pie) y "Mi cuenta" con Configuración, Ayuda y Acerca de
// nosotros.
// Quieta y sin scroll: nunca de costado (overflow-x-hidden), y para que no haga falta el vertical se compacta en
// ventanas bajas, con las variantes propias de globals.css:
// - bajo (912 px de alto o menos): se oculta el recuadro decorativo, el menú arranca más arriba y las filas bajan a
//   40 px (con el mouse alcanza de sobra);
// - muy-bajo (688 px o menos): menos aire arriba, abajo, entre grupos y entre filas, y sin el título "Mi cuenta", que
//   es decorativo.
// Así entra entera desde unos 600 px de alto. Más abajo (una ventana achicada a mano) se desplaza en vez de cortarse.
// grupos: [{ titulo, items, recorrido? }]
// items / itemsInferiores: [{ href | onClick, etiqueta, icono, contador?, insignia?, deshabilitado?, recorrido? }]
export default function BarraLateral({ encabezado, grupos, tituloInferiores, itemsInferiores = [], pie, rutaActual }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col overflow-x-hidden overflow-y-auto bg-barra px-3 py-6 lg:flex bajo:py-4 muy-bajo:py-2">
      <div>{encabezado}</div>
      <nav aria-label="Navegación principal" className="flex flex-1 flex-col justify-between gap-6 pt-8 bajo:pt-4 muy-bajo:gap-3 muy-bajo:pt-3">
        <div className="flex flex-col gap-6 muy-bajo:gap-3">
          {grupos.map((grupo, indice) => (
            <div key={grupo.titulo} data-recorrido={grupo.recorrido}>
              <p id={`grupo-navegacion-${indice}`} className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-texto-suave uppercase muy-bajo:pb-1">
                {grupo.titulo}
              </p>
              <ul aria-labelledby={`grupo-navegacion-${indice}`} className="flex flex-col gap-1 muy-bajo:gap-0.5">
                {grupo.items.map((item) => (
                  <li key={item.etiqueta}>
                    <ItemNavegacion item={item} rutaActual={rutaActual} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4 muy-bajo:gap-2">
          {/* En pantallas bajas (notebooks de 1366×768 o 1280×720) el recuadro, que es decorativo, se oculta. */}
          {pie && <div className="px-1 bajo:hidden">{pie}</div>}
          <ul className="flex flex-col gap-1 muy-bajo:gap-0.5">
            {tituloInferiores && (
              <li aria-hidden="true" className="px-3 pb-1 text-sm font-semibold muy-bajo:hidden">
                {tituloInferiores}
              </li>
            )}
            {itemsInferiores.map((item) => (
              <li key={item.etiqueta}>
                <ItemNavegacion item={item} rutaActual={rutaActual} />
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </aside>
  );
}
