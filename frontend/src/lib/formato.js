// Utilidades de formato (sin JSX).

const pesos = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const pesosConCentavos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// 248500 → "$ 248.500" · 50.5 → "$ 50,50". Los centavos se muestran solo si el monto los tiene
// (la base guarda precios con 2 decimales). Primero se redondea a centavos para que no aparezcan los
// errores de las cuentas con decimales de JavaScript (0.1 + 0.2 = 0.30000000000000004).
export function formatearMoneda(valor) {
  const centavos = Math.round(valor * 100);
  return centavos % 100 === 0 ? pesos.format(centavos / 100) : pesosConCentavos.format(centavos / 100);
}

// "Pastelería Ana" → "PA"
export function iniciales(nombre) {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((palabra) => palabra[0].toUpperCase())
    .join("");
}

const relativo = new Intl.RelativeTimeFormat("es-AR", { numeric: "auto" });

// "2026-10-09T10:40:00Z" → "hace 25 minutos", "ayer", "hace 3 días"
export function tiempoRelativo(fechaIso, ahora = new Date()) {
  const segundos = Math.round((new Date(fechaIso) - ahora) / 1000);
  const unidades = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unidad, enSegundos] of unidades) {
    if (Math.abs(segundos) >= enSegundos) return relativo.format(Math.round(segundos / enSegundos), unidad);
  }
  return "recién";
}

// 1 → "1 unidad", 3 → "3 unidades"
export function pluralizar(cantidad, singular, plural = `${singular}s`) {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

const lista = new Intl.ListFormat("es-AR", { style: "long", type: "conjunction" });

// ["Remera", "Gorro", "Buzo"] → "Remera, Gorro y Buzo"
export function listar(textos) {
  return lista.format(textos);
}

// hourCycle h23: "19:32" (algunos navegadores usan 12 h para es-AR y mostraban "07:32 p. m.").
const hora = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const diaMes = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" });
const fechaLarga = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric" });

const mismoDia = (a, b) => a.toDateString() === b.toDateString();

// "19:32"
export function formatearHora(fechaIso) {
  return hora.format(new Date(fechaIso));
}

// "Hoy", "Ayer" o "8 oct."
export function formatearDia(fechaIso, ahora = new Date()) {
  const fecha = new Date(fechaIso);
  const ayer = new Date(ahora);
  ayer.setDate(ahora.getDate() - 1);
  if (mismoDia(fecha, ahora)) return "Hoy";
  if (mismoDia(fecha, ayer)) return "Ayer";
  return diaMes.format(fecha);
}

// Date → "2026-10-14T18:30": lo que usa un <input type="datetime-local"> (en hora local).
export function aCampoFechaHora(fecha) {
  const dos = (n) => String(n).padStart(2, "0");
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}T${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

// "8 de octubre de 2026 · 19:32 hs"
export function formatearFechaHora(fechaIso) {
  return `${fechaLarga.format(new Date(fechaIso))} · ${formatearHora(fechaIso)} hs`;
}
