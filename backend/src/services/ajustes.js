// Ajustes guardados en la base de datos (se editan en Admin → Integraciones) que sobrescriben las variables de entorno.
import { todos, query } from '../models/db.js';
import { config } from '../config/index.js';
import { resetTransporte } from './notificador.js';

const num = v => Number(v) || 0;
export const CAMPOS = [
  ['GOOGLE_CLIENT_ID', 'Google · ID de cliente OAuth', false, v => { config.google.clientId = v; }],
  ['IA_PROVEEDOR', 'IA · proveedor (gemini, groq u ollama)', false, v => { config.ia.proveedor = v || 'gemini'; }],
  ['IA_API_KEY', 'IA · clave de API (gratuita)', true, v => { config.ia.apiKey = v; }],
  ['IA_MODELO', 'IA · modelo (opcional)', false, v => { config.ia.modelo = v; }],
  ['WHATSAPP_TOKEN', 'WhatsApp · token de acceso', true, v => { config.whatsapp.token = v; }],
  ['WHATSAPP_PHONE_ID', 'WhatsApp · ID del número', false, v => { config.whatsapp.phoneId = v; }],
  ['WHATSAPP_TEMPLATE', 'WhatsApp · plantilla aprobada (opcional)', false, v => { config.whatsapp.plantilla = v; }],
  ['WHATSAPP_VERIFY_TOKEN', 'WhatsApp · token de verificación del webhook', false, v => { config.whatsapp.verifyToken = v || 'droply-verify'; }],
  ['WHATSAPP_NUMERO', 'WhatsApp · número del negocio (se muestra en la web)', false, v => { config.whatsapp.numero = v; }],
  ['TELEGRAM_BOT_TOKEN', 'Telegram · token del bot', true, v => { config.telegram.token = v; }],
  ['TELEGRAM_BOT_USERNAME', 'Telegram · usuario del bot', false, v => { config.telegram.usuario = v || 'DroplyBot'; }],
  ['SMTP_HOST', 'Gmail/SMTP · servidor (smtp.gmail.com)', false, v => { config.smtp.host = v; resetTransporte(); }],
  ['SMTP_PORT', 'Gmail/SMTP · puerto (465)', false, v => { config.smtp.port = num(v) || 587; resetTransporte(); }],
  ['SMTP_USER', 'Gmail/SMTP · usuario (tu Gmail)', false, v => { config.smtp.user = v; resetTransporte(); }],
  ['SMTP_PASS', 'Gmail/SMTP · contraseña de aplicación', true, v => { config.smtp.pass = v; resetTransporte(); }],
  ['SMTP_FROM', 'Gmail/SMTP · remitente', false, v => { config.smtp.from = v; resetTransporte(); }],
];
const porClave = Object.fromEntries(CAMPOS.map(c => [c[0], c]));
export async function cargarAjustes() { for (const f of await todos('SELECT clave, valor FROM configuracion')) porClave[f.clave]?.[3](f.valor); }
export async function guardarAjustes(obj) {
  for (const [k, v] of Object.entries(obj)) {
    const c = porClave[k]; if (!c || v === undefined || v === null || /^•+/.test(String(v))) continue; // enmascarado = sin cambios
    const val = String(v).trim();
    if (val === '') await query('DELETE FROM configuracion WHERE clave = $1', [k]);
    else await query('INSERT INTO configuracion (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = NOW()', [k, val]);
    c[3](val === '' ? '' : val);
  }
}
export async function leerAjustes() {
  const filas = Object.fromEntries((await todos('SELECT clave, valor FROM configuracion')).map(f => [f.clave, f.valor]));
  return CAMPOS.map(([clave, etiqueta, secreto]) => ({ clave, etiqueta, secreto, configurado: !!filas[clave], valor: secreto ? (filas[clave] ? '••••' + filas[clave].slice(-4) : '') : (filas[clave] ?? '') }));
}
