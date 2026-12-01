const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { errorHandler } = require('./middlewares/errorHandler');

const app = express();
const PORT = process.env.PORT || 4000;

// CORS: si CORS_ORIGINS está definida (direcciones separadas por coma, sin barra final), solo esos
// sitios pueden llamar a la API desde un navegador. Si no está definida, se permite cualquiera
// (útil en desarrollo). Los pedidos sin "Origin" (Meta, curl) no pasan por el navegador y se permiten.
const corsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: (origin, callback) =>
      callback(null, !origin || corsOrigins.length === 0 || corsOrigins.includes(origin)),
  })
);
// Se guarda el cuerpo tal cual llegó (rawBody): la firma del webhook de WhatsApp se calcula
// sobre esos bytes exactos y no se puede verificar con el JSON ya parseado.
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);

// Webhook de WhatsApp: público (lo llama Meta), por eso va antes del router con auth.
app.use('/api/whatsapp/webhook', require('./routes/whatsappWebhook'));

app.use('/api', require('./routes'));

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

app.use(errorHandler);

// Solo levanta el servidor si se ejecuta directamente (node src/app.js),
// no cuando los tests lo importan con require.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;