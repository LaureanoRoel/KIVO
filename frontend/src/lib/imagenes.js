// Fotos en el navegador, sin librerías (con <img> y <canvas>). Solo corre del lado del cliente.

// Achica una foto pesada: la redibuja con el lado mayor en `ladoMaximo` px como mucho y la devuelve como JPEG.
// Va sobre fondo blanco (un PNG con transparencia queda blanco detrás). Si el navegador no puede leerla, falla.
export async function achicarFoto(archivo, { ladoMaximo = 2000, calidad = 0.85 } = {}) {
  const direccion = URL.createObjectURL(archivo);
  try {
    const imagen = new Image();
    imagen.src = direccion;
    await imagen.decode();
    const escala = Math.min(1, ladoMaximo / Math.max(imagen.naturalWidth, imagen.naturalHeight));
    const ancho = Math.max(1, Math.round(imagen.naturalWidth * escala));
    const alto = Math.max(1, Math.round(imagen.naturalHeight * escala));
    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const contexto = lienzo.getContext("2d");
    contexto.fillStyle = "#ffffff";
    contexto.fillRect(0, 0, ancho, alto);
    contexto.drawImage(imagen, 0, 0, ancho, alto);
    const blob = await new Promise((resolver, rechazar) =>
      lienzo.toBlob((resultado) => (resultado ? resolver(resultado) : rechazar(new Error("No pudimos procesar la foto."))), "image/jpeg", calidad),
    );
    return new File([blob], `${archivo.name.replace(/\.[^.]+$/, "") || "foto"}.jpg`, { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(direccion);
  }
}

// La foto como data URL (texto): para previsualizarla antes de guardar.
export function leerComoDataUrl(archivo) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(lector.result);
    lector.onerror = () => rechazar(new Error("No pudimos leer la foto."));
    lector.readAsDataURL(archivo);
  });
}
