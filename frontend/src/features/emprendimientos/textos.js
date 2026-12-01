// Textos compartidos de emprendimientos (selector, hoja de mobile y "Configuración inicial").

// "1.er", "2.do", "3.er", como en el diseño ("Crear 3.er emprendimiento", "Guardar 2.do emprendimiento").
const ORDINALES = { 1: "1.er", 2: "2.do", 3: "3.er" };
export const ordinal = (numero) => ORDINALES[numero] ?? `${numero}.º`;

// ["retiro", "envio"] → "Retiro en el local y envío". Va donde el diseño pone el rubro ("Gastronomía"), que la
// base todavía no guarda.
export function resumenModalidades(modalidades = []) {
  const retiro = modalidades.includes("retiro");
  const envio = modalidades.includes("envio");
  if (retiro && envio) return "Retiro en el local y envío";
  if (retiro) return "Retiro en el local";
  if (envio) return "Envío a domicilio";
  return "Sin forma de entrega elegida";
}
