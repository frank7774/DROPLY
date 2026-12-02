import crypto from 'node:crypto';
import { z, HttpError } from '../middlewares/index.js';
import { uno, query } from '../models/db.js';
import { config } from '../config/index.js';
import { enviarWhatsApp } from '../services/notificador.js';
import { procesarMensajeWhatsApp } from '../services/asistente.js';
import { publico } from './auth.js';

/** Acepta 987654321, 51987654321 o +51987654321 (y otros números E.164). */
export function normalizarTelefono(t) {
  const s = String(t || '').replace(/[\s().-]/g, '');
  if (/^9\d{8}$/.test(s)) return `+51${s}`;
  if (/^519\d{8}$/.test(s)) return `+${s}`;
  if (/^\+\d{8,15}$/.test(s)) return s;
  return null;
}
export const esquemas = {
  telefono: z.object({ telefono: z.string().min(7).max(25) }),
  codigo: z.object({ codigo: z.string().regex(/^\d{6}$/, 'el código tiene 6 dígitos') }),
  canales: z.object({ whatsapp: z.boolean() }),
};
export async function guardarTelefono(req, res) {
  const tel = normalizarTelefono(req.body.telefono);
  if (!tel) throw new HttpError(400, 'Número no válido. Ejemplo: 987654321 o +51987654321.');
  const actual = await uno('SELECT codigo_telefono_expira FROM usuarios WHERE id = $1', [req.usuario.id]);
  if (actual?.codigo_telefono_expira && new Date(actual.codigo_telefono_expira).getTime() - Date.now() > 9 * 60_000) throw new HttpError(429, 'Espera un minuto antes de pedir otro código.');
  if (await uno('SELECT 1 FROM usuarios WHERE telefono = $1 AND telefono_verificado AND id <> $2', [tel, req.usuario.id])) throw new HttpError(409, 'Ese número ya está vinculado a otra cuenta.');
  const codigo = String(crypto.randomInt(100000, 1000000));
  await query(`UPDATE usuarios SET telefono = $1, telefono_verificado = FALSE, whatsapp_activo = FALSE, codigo_telefono = $2, codigo_telefono_expira = NOW() + INTERVAL '10 minutes' WHERE id = $3`, [tel, codigo, req.usuario.id]);
  try { await enviarWhatsApp(tel, `Droply: tu código de verificación es ${codigo}. Vence en 10 minutos.`); } catch (e) { throw new HttpError(502, `No se pudo enviar el código por WhatsApp (${e.message}).`); }
  res.json({ mensaje: 'Te enviamos un código de 6 dígitos por WhatsApp.', telefono: tel, ...(config.env !== 'production' && !config.whatsapp.token && { codigo_demo: codigo }) });
}
export async function verificarTelefono(req, res) {
  const u = await uno('SELECT * FROM usuarios WHERE id = $1', [req.usuario.id]);
  if (!u?.codigo_telefono || new Date(u.codigo_telefono_expira) < new Date()) throw new HttpError(400, 'El código venció. Pide uno nuevo.');
  if (u.codigo_telefono !== req.body.codigo) throw new HttpError(400, 'Código incorrecto.');
  try { const v = await uno('UPDATE usuarios SET telefono_verificado = TRUE, whatsapp_activo = TRUE, codigo_telefono = NULL, codigo_telefono_expira = NULL WHERE id = $1 RETURNING *', [u.id]); res.json({ mensaje: 'Número verificado. Las alertas por WhatsApp quedaron activas.', usuario: publico(v) }); }
  catch (e) { if (e.code === '23505') throw new HttpError(409, 'Ese número ya está vinculado a otra cuenta.'); throw e; }
}
export async function canales(req, res) {
  const u = await uno('SELECT telefono_verificado FROM usuarios WHERE id = $1', [req.usuario.id]);
  if (req.body.whatsapp && !u?.telefono_verificado) throw new HttpError(400, 'Primero verifica tu número de teléfono.');
  res.json(publico(await uno('UPDATE usuarios SET whatsapp_activo = $1 WHERE id = $2 RETURNING *', [req.body.whatsapp, req.usuario.id])));
}
export async function quitarTelefono(req, res) {
  await query('UPDATE usuarios SET telefono = NULL, telefono_verificado = FALSE, whatsapp_activo = FALSE, codigo_telefono = NULL, codigo_telefono_expira = NULL WHERE id = $1', [req.usuario.id]); res.status(204).end();
}
// Webhook de WhatsApp Cloud API: verificación del endpoint + baja con "BAJA"/"STOP".
export const verificarWebhook = (req, res) => (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === config.whatsapp.verifyToken ? res.status(200).send(req.query['hub.challenge']) : res.sendStatus(403));
export async function recibirWebhook(req, res) {
  const msgs = req.body?.entry?.flatMap(e => e.changes?.flatMap(c => c.value?.messages ?? []) ?? []) ?? [];
  const tarea = (async () => {
    for (const m of msgs) {
      if (m.type !== 'text' || !m.text?.body) continue;
      try { await enviarWhatsApp(`+${m.from}`, await procesarMensajeWhatsApp(`+${m.from}`, m.text.body)); } catch (e) { console.error('[whatsapp] no se pudo responder:', e.message); }
    }
  })();
  res.sendStatus(200); // Meta exige responder rápido
  if (config.serverless) { const { waitUntil } = await import('@vercel/functions'); waitUntil(tarea); } else await tarea; // en Vercel la función sigue viva hasta terminar
}
