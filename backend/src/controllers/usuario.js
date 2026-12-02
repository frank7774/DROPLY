import crypto from 'node:crypto';
import { z, HttpError } from '../middlewares/index.js';
import { uno, todos, query, parametros } from '../models/db.js';
import { config } from '../config/index.js';
import { enviarTelegram } from '../services/notificador.js';

export const esquemas = {
  seguir: z.object({ producto_id: z.number().int().positive(), precio_objetivo: z.number().positive().nullable().optional() }),
  editar: z.object({ precio_objetivo: z.number().positive().nullable().optional(), activa: z.boolean().optional() }),
  reporte: z.object({ motivo: z.string().trim().max(200).optional() }),
};
async function usuarioVerificado(id) {
  const u = await uno('SELECT * FROM usuarios WHERE id = $1', [id]);
  if (!u) throw new HttpError(401, 'Usuario no encontrado.');
  if (!u.correo_verificado) throw new HttpError(403, 'Verifica tu correo para usar esta función (RN04).');
  return u;
}
export async function seguir(req, res) {
  const u = await usuarioVerificado(req.usuario.id); const p = await parametros();
  const limite = p[`limite_seguimientos_${u.plan === 'premium' ? 'premium' : 'gratuito'}`] ?? 20;
  const { n } = await uno('SELECT COUNT(*)::int AS n FROM listas_seguimiento WHERE usuario_id = $1 AND activa', [u.id]);
  const existe = await uno('SELECT id FROM listas_seguimiento WHERE usuario_id = $1 AND producto_id = $2', [u.id, req.body.producto_id]);
  if (!existe && n >= limite) throw new HttpError(403, `Tu plan permite seguir hasta ${limite} productos (RN05).`);
  if (!(await uno('SELECT id FROM productos WHERE id = $1', [req.body.producto_id]))) throw new HttpError(404, 'Producto no encontrado.');
  const s = await uno(`INSERT INTO listas_seguimiento (usuario_id, producto_id, precio_objetivo) VALUES ($1,$2,$3)
    ON CONFLICT (usuario_id, producto_id) DO UPDATE SET precio_objetivo = EXCLUDED.precio_objetivo, activa = TRUE RETURNING *`, [u.id, req.body.producto_id, req.body.precio_objetivo ?? null]);
  res.status(201).json(s);
}
export const seguimientos = async (req, res) => res.json(await todos(
  `SELECT s.id, s.producto_id, s.precio_objetivo::float, s.activa, p.nombre, t.nombre AS tienda, p.url, u.precio::float AS precio_actual,
          o.tipo AS oferta_tipo, o.porcentaje_descuento::float AS descuento_pct
     FROM listas_seguimiento s JOIN productos p ON p.id = s.producto_id JOIN tiendas t ON t.id = p.tienda_id
     JOIN LATERAL (SELECT precio FROM precios_historial WHERE producto_id = p.id ORDER BY capturado_en DESC LIMIT 1) u ON TRUE
     LEFT JOIN LATERAL (SELECT tipo, porcentaje_descuento FROM ofertas_detectadas WHERE producto_id = p.id AND estado = 'activa' ORDER BY detectada_en DESC LIMIT 1) o ON TRUE
    WHERE s.usuario_id = $1 ORDER BY s.id DESC`, [req.usuario.id]));
export async function editarSeguimiento(req, res) {
  const s = await uno(`UPDATE listas_seguimiento SET precio_objetivo = COALESCE($1, precio_objetivo), activa = COALESCE($2, activa) WHERE id = $3 AND usuario_id = $4 RETURNING *`,
    [req.body.precio_objetivo ?? null, req.body.activa ?? null, req.params.id, req.usuario.id]);
  if (!s) throw new HttpError(404, 'Seguimiento no encontrado.'); res.json(s);
}
export async function quitarSeguimiento(req, res) {
  const r = await query('DELETE FROM listas_seguimiento WHERE id = $1 AND usuario_id = $2', [req.params.id, req.usuario.id]);
  if (!r.rowCount) throw new HttpError(404, 'Seguimiento no encontrado.'); res.status(204).end();
}
export const notificaciones = async (req, res) => res.json(await todos(
  `SELECT id, oferta_id, producto_id, canal, mensaje, enviada_en, leida FROM notificaciones WHERE usuario_id = $1 ORDER BY enviada_en DESC LIMIT 50`, [req.usuario.id]));
export async function leerNotificaciones(req, res) { await query('UPDATE notificaciones SET leida = TRUE WHERE usuario_id = $1', [req.usuario.id]); res.status(204).end(); }
export async function reportar(req, res) {
  await usuarioVerificado(req.usuario.id);
  const o = await uno('SELECT id FROM ofertas_detectadas WHERE id = $1', [req.params.id]);
  if (!o) throw new HttpError(404, 'Oferta no encontrada.');
  await query('INSERT INTO reportes_oferta (oferta_id, usuario_id, motivo) VALUES ($1,$2,$3)', [o.id, req.usuario.id, req.body.motivo ?? null]);
  const { n } = await uno('SELECT COUNT(*)::int AS n FROM reportes_oferta WHERE oferta_id = $1', [o.id]);
  const p = await parametros(); const oculta = n >= (p.reportes_para_ocultar ?? 3); // RN09
  if (oculta) await query(`UPDATE ofertas_detectadas SET estado = 'oculta' WHERE id = $1`, [o.id]);
  res.status(201).json({ reportes: n, oculta });
}
// ---- Telegram: vinculación por deep link ----
export async function vincularTelegram(req, res) {
  await usuarioVerificado(req.usuario.id);
  const codigo = crypto.randomBytes(5).toString('hex').toUpperCase();
  await query('UPDATE usuarios SET codigo_telegram = $1 WHERE id = $2', [codigo, req.usuario.id]);
  res.json({ codigo, enlace: `https://t.me/${config.telegram.usuario}?start=${codigo}` });
}
export async function desvincularTelegram(req, res) { await query('UPDATE usuarios SET telegram_id = NULL WHERE id = $1', [req.usuario.id]); res.status(204).end(); }
export async function webhookTelegram(req, res) {
  if (config.telegram.secreto && req.headers['x-telegram-bot-api-secret-token'] !== config.telegram.secreto) throw new HttpError(401, 'Secreto inválido.');
  const m = req.body?.message; const texto = m?.text || '';
  if (m && texto.startsWith('/start ')) {
    const u = await uno('UPDATE usuarios SET telegram_id = $1, codigo_telegram = NULL WHERE codigo_telegram = $2 RETURNING nombre', [String(m.chat.id), texto.slice(7).trim().toUpperCase()]);
    await enviarTelegram(m.chat.id, u ? `✅ ¡Listo, ${u.nombre}! Tu cuenta de Droply quedó vinculada. Te avisaré de ofertas reales.` : 'El código no es válido o ya fue usado.').catch(() => {});
  }
  res.json({ ok: true });
}
