import { mensajeLegible } from "@/services/api";

// Errores de la API en un formulario (#166). Cuando backend rechaza datos responde 400 con
// details: { campoDeLaApi: ["mensaje"] } (docs/contratos.md, "Convenciones"). En vez de un mensaje general
// ("Datos inválidos"), se marca en rojo el campo exacto con el mensaje de backend.
// campos: { campoDeLaApi: "campoDelFormulario" }, por ejemplo { phoneNumber: "telefono" }.
// Lo que no tiene campo en el formulario va arriba, como mensaje general. Cualquier otro error, también.
// Si el mensaje de un campo viene técnico o en inglés (los de Zod sin mensaje propio, ej. "Invalid uuid"), va
// "Revisá este dato." en su lugar.
export function mostrarErrorEnFormulario(error, setError, campos = {}) {
  const detalle = error?.estado === 400 && error.detalle && typeof error.detalle === "object" ? error.detalle : null;
  if (!detalle) {
    setError("root", { message: error?.message ?? "No pudimos guardar. Probá de nuevo." });
    return;
  }
  const otros = [];
  let marcados = 0;
  for (const [campoApi, mensajes] of Object.entries(detalle)) {
    const original = [].concat(mensajes)[0];
    if (!original) continue;
    if (campos[campoApi]) {
      setError(campos[campoApi], { type: "servidor", message: mensajeLegible(original, "Revisá este dato.") });
      marcados += 1;
    } else {
      const otro = mensajeLegible(original, null);
      if (otro) otros.push(otro);
    }
  }
  const general = otros.length ? otros.join(" ") : marcados ? "Revisá los datos marcados en rojo." : error.message;
  setError("root", { message: general });
}
