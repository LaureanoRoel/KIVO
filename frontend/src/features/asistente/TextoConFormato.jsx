import { Fragment } from "react";

// Gemini contesta con un poco de Markdown: **negrita**, *cursiva*, viñetas ("* " o "- "), listas numeradas y
// títulos ("### "). Esto lo muestra con formato, sin librerías y sin HTML: cada parte es un elemento de React, así
// que un texto con etiquetas se ve como texto y no se ejecuta nada.

// **negrita** y *cursiva* dentro de un renglón.
function enLinea(texto) {
  return texto.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((parte, indice) => {
    if (/^\*\*[^*]+\*\*$/.test(parte)) return <strong key={indice} className="font-semibold">{parte.slice(2, -2)}</strong>;
    if (/^\*[^*\s][^*]*\*$/.test(parte)) return <em key={indice}>{parte.slice(1, -1)}</em>;
    return <Fragment key={indice}>{parte}</Fragment>;
  });
}

// Agrupa los renglones seguidos del mismo tipo: párrafo, viñetas, lista numerada o título.
function bloquesDe(texto) {
  const bloques = [];
  let anterior = null;
  for (const crudo of texto.replace(/\r/g, "").split("\n")) {
    const linea = crudo.trim();
    if (!linea) {
      anterior = null; // un renglón vacío corta el bloque
      continue;
    }
    const vineta = linea.match(/^[*-]\s+(.*)$/);
    const numero = linea.match(/^\d+[.)]\s+(.*)$/);
    const titulo = linea.match(/^#{1,6}\s+(.*)$/);
    const tipo = vineta ? "ul" : numero ? "ol" : titulo ? "titulo" : "p";
    const contenido = vineta?.[1] ?? numero?.[1] ?? titulo?.[1] ?? linea;
    if (anterior && anterior.tipo === tipo && tipo !== "titulo") anterior.lineas.push(contenido);
    else {
      anterior = { tipo, lineas: [contenido] };
      bloques.push(anterior);
    }
  }
  return bloques;
}

export default function TextoConFormato({ texto }) {
  return (
    <div className="flex flex-col gap-2">
      {bloquesDe(texto).map((bloque, indice) => {
        if (bloque.tipo === "ul" || bloque.tipo === "ol") {
          const Lista = bloque.tipo;
          return (
            <Lista key={indice} className={`flex flex-col gap-1 pl-5 ${bloque.tipo === "ul" ? "list-disc" : "list-decimal"}`}>
              {bloque.lineas.map((linea, i) => (
                <li key={i}>{enLinea(linea)}</li>
              ))}
            </Lista>
          );
        }
        if (bloque.tipo === "titulo") return <p key={indice} className="font-semibold">{enLinea(bloque.lineas[0])}</p>;
        return (
          <p key={indice}>
            {bloque.lineas.map((linea, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {enLinea(linea)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
