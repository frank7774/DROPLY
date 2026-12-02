import nodemailer from 'nodemailer';
import { config } from '../config/index.js';
let transporte;
export const resetTransporte = () => { transporte = undefined; };
function tr() {
  if (!config.smtp.host) return null;
  transporte ??= nodemailer.createTransport({ host: config.smtp.host, port: config.smtp.port, secure: config.smtp.port === 465, auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined });
  return transporte;
}
export async function enviarCorreo(a, asunto, texto) {
  const t = tr();
  if (!t) { console.log(`[correo simulado] a=${a} asunto="${asunto}"\n${texto}`); return 'simulado'; }
  await t.sendMail({ from: config.smtp.from, to: a, subject: asunto, text: texto });
  return 'enviado';
}
export async function enviarTelegram(chatId, texto) {
  if (!config.telegram.token) { console.log(`[telegram simulado] chat=${chatId}: ${texto}`); return 'simulado'; }
  const r = await fetch(`https://api.telegram.org/bot${config.telegram.token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: texto, disable_web_page_preview: false }),
  });
  if (!r.ok) throw new Error(`Telegram respondió ${r.status}`);
  return 'enviado';
}

/** WhatsApp Cloud API (Meta). Con WHATSAPP_TEMPLATE usa una plantilla aprobada (necesario para escribir primero al usuario). */
export async function enviarWhatsApp(telefono, texto) {
  const w = config.whatsapp;
  if (!w.token || !w.phoneId) { console.log(`[whatsapp simulado] a=${telefono}: ${texto}`); return 'simulado'; }
  const to = telefono.replace(/^\+/, '');
  const body = w.plantilla
    ? { messaging_product: 'whatsapp', to, type: 'template', template: { name: w.plantilla, language: { code: w.idioma }, components: [{ type: 'body', parameters: [{ type: 'text', text: texto.replace(/\s*\n+\s*/g, ' · ').slice(0, 900) }] }] } }
    : { messaging_product: 'whatsapp', to, type: 'text', text: { body: texto } };
  const r = await fetch(`https://graph.facebook.com/v20.0/${w.phoneId}/messages`, { method: 'POST', headers: { Authorization: `Bearer ${w.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`WhatsApp respondió ${r.status}`);
  return 'enviado';
}
