// Botón base. Altura estricta de 48px (h-12, grilla de UX) y foco visible para teclado.
// Diseños de Yamila: el oscuro confirma ("Crear pedido"), el rosa crea algo nuevo ("Nuevo pedido", "Agregar nuevo
// cliente") y el gris acompaña ("Cancelar", "Editar"). El rosa va con texto oscuro: con blanco no se lee.
const variantes = {
  primario: "bg-primario text-white hover:bg-primario-hover",
  acento: "bg-acento text-texto hover:bg-acento-hover",
  secundario: "border border-borde bg-primario-suave text-texto hover:bg-borde",
  // Volver a habilitar algo ("Activar" en Mi catálogo): el verde suave de la paleta con texto verde oscuro (6,9:1).
  exito: "border border-exito/30 bg-exito-suave text-exito-texto hover:border-exito",
  texto: "text-texto underline underline-offset-4 hover:text-primario-hover",
  // Acciones destructivas (ej. "Sí, cancelar").
  peligro: "bg-error-texto text-white hover:bg-error",
};

// chico: los botones de 40px de las tarjetas (Consultar / Editar / Desactivar), como el contador del UI Kit.
// Va como opción y no como className porque dos clases de la misma propiedad (h-12 y h-10) no se pisan por el
// orden en que se escriben: gana la que Tailwind pone después en el CSS.
const tamanos = {
  normal: "h-12 px-4 text-sm",
  chico: "h-10 px-2 text-xs",
};

// Se exporta para dar el mismo aspecto a un <Link> que navega ("Ver pedidos", "Nuevo pedido").
export function clasesBoton({ variante = "primario", anchoCompleto = false, tamano = "normal" } = {}) {
  return `inline-flex ${tamanos[tamano]} items-center justify-center gap-2 rounded-control font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario disabled:cursor-not-allowed disabled:opacity-50 ${variantes[variante]} ${anchoCompleto ? "w-full" : ""}`;
}

export default function Boton({ variante = "primario", anchoCompleto = false, tamano = "normal", className = "", ...props }) {
  return <button type="button" className={`${clasesBoton({ variante, anchoCompleto, tamano })} ${className}`} {...props} />;
}
