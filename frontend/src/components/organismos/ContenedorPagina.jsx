// Contenedor de cada pantalla con la grilla de UX/UI (docs/ux-ui/grilla.md):
// - Mobile: 4 columnas, márgenes 16px (px-4), gutter 16px (gap-4), máximo 360px centrado.
// - Desktop (lg): 12 columnas, márgenes 32px (px-8), gutter 24px (gap-6).
// Los hijos eligen su ancho en desktop con lg:col-span-8 (principal), lg:col-span-4 (contextual)
// o lg:col-span-12 (todo el ancho). En mobile cada hijo ocupa el 100%.
export default function ContenedorPagina({ children, className = "" }) {
  return (
    <main
      className={`mx-auto grid w-full max-w-movil grid-cols-1 content-start gap-4 px-4 py-4 lg:max-w-none lg:grid-cols-12 lg:gap-6 lg:px-8 lg:py-8 ${className}`}
    >
      {children}
    </main>
  );
}
