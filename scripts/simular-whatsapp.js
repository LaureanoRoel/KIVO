#!/usr/bin/env node
// Simula un mensaje (o un cambio de estado) de WhatsApp, firmado como lo hace Meta, y lo manda
// al servidor local. Sirve para probar el webhook sin Meta, sin túnel y sin tokens.
//
// Uso (parado en la raíz del repo, con el servidor corriendo con "npm run dev"):
//   node scripts/simular-whatsapp.js "Hola, quiero velas"
//   node scripts/simular-whatsapp.js "Otro" --from 5491155556666 --name "Ana"
//   node scripts/simular-whatsapp.js --status delivered --id wamid.XXXX   (cambio de estado)
//   node scripts/simular-whatsapp.js "repetido" --id wamid.PRUEBA1        (mismo id = reintento de Meta)
//
// Lee del .env de la carpeta actual:
//   WHATSAPP_APP_SECRET        el mismo que usa el servidor (para esta prueba puede ser cualquier texto)
//   WHATSAPP_PHONE_NUMBER_ID   el PHONE_NUMBER_ID de la fila de whatsappConfig (o pasarlo con --phone-id)
// Los mensajes se guardan en la base a la que apunta el servidor: son datos de prueba, hay que borrarlos.

const fs = require('fs');
const crypto = require('crypto');

try {
  for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {
  /* sin .env: se usan las variables del entorno */
}

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return def;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};

const url = opt('url', 'http://localhost:4000/api/whatsapp/webhook');
const phoneNumberId = opt('phone-id', process.env.WHATSAPP_PHONE_NUMBER_ID);
const from = opt('from', '5491100000001');
const name = opt('name', 'Cliente de prueba');
const status = opt('status', null);
const idArg = opt('id', null);
const wamid = idArg || `wamid.PRUEBA${Date.now()}${Math.floor(Math.random() * 1000)}`;
const text = args.join(' ') || 'Hola, esto es una prueba';
const secret = process.env.WHATSAPP_APP_SECRET;

if (!phoneNumberId) {
  console.error('Falta el PHONE_NUMBER_ID: pasalo con --phone-id o definí WHATSAPP_PHONE_NUMBER_ID en tu .env (es el de la fila de whatsappConfig).');
  process.exit(1);
}
if (!secret) {
  console.error('Falta WHATSAPP_APP_SECRET en tu .env. Para esta prueba puede ser cualquier texto.');
  process.exit(1);
}
if (status && !idArg) {
  console.error('Para cambiar un estado hace falta --id con el id del mensaje.');
  process.exit(1);
}

const value = {
  messaging_product: 'whatsapp',
  metadata: { display_phone_number: '5491100000000', phone_number_id: phoneNumberId },
};
if (status) {
  value.statuses = [{ id: wamid, status, timestamp: String(Math.floor(Date.now() / 1000)), recipient_id: from }];
} else {
  value.contacts = [{ profile: { name }, wa_id: from }];
  value.messages = [
    { from, id: wamid, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: text } },
  ];
}
const payload = { object: 'whatsapp_business_account', entry: [{ id: 'waba-prueba', changes: [{ field: 'messages', value }] }] };

const raw = JSON.stringify(payload);
const signature = 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');

(async () => {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': signature },
      body: raw,
    });
    console.log(`Respuesta del servidor: ${res.status}`);
    if (res.status === 200) {
      console.log(status ? `Estado enviado para ${wamid}.` : `Mensaje enviado (id ${wamid}). Mirá las tablas contacts, conversations y messages.`);
    } else if (res.status === 401) {
      console.log('401: la firma no coincide. El WHATSAPP_APP_SECRET del servidor y el de este script tienen que ser iguales (reiniciá el servidor si lo cambiaste).');
    } else if (res.status === 500) {
      console.log('500: falta alguna variable en el .env (por ejemplo SUPABASE_SERVICE_ROLE_KEY) o falló la base. Mirá la terminal del servidor.');
    }
  } catch (err) {
    console.error('No se pudo conectar al servidor. ¿Está corriendo "npm run dev"?', err.message);
    process.exit(1);
  }
})();