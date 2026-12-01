-- Las conversaciones nuevas de WhatsApp arrancan con la IA prendida (se puede apagar por conversacion).
-- Las que ya existen no cambian. Ademas hace falta WHATSAPP_AI_ENABLED=true en el backend.
alter table "conversations" alter column "aiEnabled" set default true;
