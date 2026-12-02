import { z, HttpError } from '../middlewares/index.js';
import { todos, uno, parametros } from '../models/db.js';
import { config } from '../config/index.js';
import { iaInfo } from '../services/ia.js';
import { buscarProductos, productoPorId, comparacion, feedOfertas } from '../models/consultas.js';

export const esquemas = {
  busqueda: z.object({ q: z.string().trim().max(100).optional(), categoria: z.string().max(60).optional(), tienda: z.coerce.number().int().optional(),
    min: z.coerce.number().min(0).optional(), max: z.coerce.number().min(0).optional(), solo_ofertas: z.enum(['true', 'false']).optional(), con_descuento: z.enum(['true', 'false']).optional(), destacado: z.enum(['true', 'false']).optional(),
    orden: z.string().max(20).optional(), limite: z.coerce.number().int().min(1).max(60).optional(), pagina: z.coerce.number().int().min(1).optional() }),
  ofertas: z.object({ tipo: z.enum(['liquidacion_real', 'posible_error_precio', 'descuento_aparente']).optional(), categoria: z.string().max(60).optional(), orden: z.string().max(20).optional(), limite: z.coerce.number().int().min(1).max(60).optional() }),
};
export const productos = async (req, res) => { const { solo_ofertas, con_descuento, destacado, ...f } = req.query; res.json(await buscarProductos({ ...f, soloOfertas: solo_ofertas === 'true', conDescuento: con_descuento === 'true', destacado: destacado === 'true' })); };
export async function producto(req, res) {
  const p = await productoPorId(Number(req.params.id));
  if (!p) throw new HttpError(404, 'Producto no encontrado.');
  const otras = await comparacion(p.clave_comparacion, p.id);
  res.json({ ...p, comparacion: otras.map(o => ({ id: o.id, tienda: o.tienda, precio_actual: o.precio_actual, url: o.url, oferta_tipo: o.oferta_tipo })) });
}
export async function historial(req, res) {
  const dias = Math.min(Math.max(Number(req.query.dias) || 90, 1), 365);
  const filas = await todos(`SELECT capturado_en AS fecha, precio::float AS precio, disponible FROM precios_historial WHERE producto_id = $1 AND capturado_en > NOW() - make_interval(days => $2) ORDER BY capturado_en`, [req.params.id, dias]);
  res.json(filas);
}
export async function ofertas(req, res) { const p = await parametros(); res.json(await feedOfertas({ ...req.query, horasConfirmar: p.horas_por_confirmar ?? 24 })); }
export const categorias = async (_q, res) => res.json(await todos('SELECT id, nombre, slug FROM categorias ORDER BY id'));
export const tiendas = async (_q, res) => res.json(await todos('SELECT id, nombre, url_base FROM tiendas WHERE activa ORDER BY id'));
export async function estadisticas(_q, res) {
  res.json(await uno(`SELECT (SELECT COUNT(*) FROM productos)::int AS productos, (SELECT COUNT(*) FROM tiendas WHERE activa)::int AS tiendas,
    (SELECT COUNT(*) FROM precios_historial)::int AS capturas, (SELECT COUNT(*) FROM ofertas_detectadas WHERE estado = 'activa' AND tipo <> 'descuento_aparente')::int AS ofertas`));
}

const UA_NAVEGADOR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
async function traerImagen(url) {
  let motivo = '';
  for (const ua of [config.worker.userAgent, UA_NAVEGADOR]) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': ua, Accept: 'image/avif,image/webp,image/*,*/*;q=0.8', Referer: new URL(url).origin + '/' }, signal: AbortSignal.timeout(15000), redirect: 'follow' });
      const tipo = r.headers.get('content-type') || '';
      if (r.ok && tipo.startsWith('image/')) { const buf = Buffer.from(await r.arrayBuffer()); if (buf.length <= 6_000_000) return { buf, tipo }; motivo = 'imagen demasiado grande'; } else motivo = `HTTP ${r.status} ${tipo}`;
    } catch (e) { motivo = e.message; }
  }
  return { motivo };
}
/** Sirve la foto del producto desde nuestro servidor (evita bloqueos por hotlinking y mezcla de contenido). Si falla, el navegador usa la URL directa. */
export async function imagen(req, res) {
  const f = await uno('SELECT imagen_url FROM productos WHERE id = $1', [req.params.id]);
  if (!f?.imagen_url) throw new HttpError(404, 'Sin imagen.');
  const r = await traerImagen(f.imagen_url);
  if (!r.buf) { console.warn(`[imagen] producto ${req.params.id}: ${r.motivo} (${f.imagen_url})`); res.set('X-Motivo', String(r.motivo).slice(0, 120)); throw new HttpError(502, 'No se pudo obtener la imagen.'); }
  res.set({ 'Content-Type': r.tipo, 'Cache-Control': 'public, max-age=604800', 'Cross-Origin-Resource-Policy': 'cross-origin' }).send(r.buf);
}
/** Diagnóstico para el admin: cuántos productos tienen imagen y si el servidor puede descargarla. */
export async function diagnosticoImagenes(_q, res) {
  const tot = await uno(`SELECT COUNT(*)::int AS productos, COUNT(imagen_url)::int AS con_imagen FROM productos`);
  const muestra = await todos(`SELECT p.id, p.nombre, p.imagen_url, t.nombre AS tienda FROM productos p JOIN tiendas t ON t.id = p.tienda_id WHERE p.imagen_url IS NOT NULL ORDER BY random() LIMIT 6`);
  const pruebas = await Promise.all(muestra.map(async m => { const r = await traerImagen(m.imagen_url); return { ...m, ok: !!r.buf, detalle: r.buf ? `${Math.round(r.buf.length / 1024)} KB` : r.motivo }; }));
  const sin = await todos(`SELECT t.nombre AS tienda, COUNT(*)::int AS total, COUNT(p.imagen_url)::int AS con_imagen FROM productos p JOIN tiendas t ON t.id = p.tienda_id GROUP BY t.nombre ORDER BY t.nombre`);
  res.json({ ...tot, porTienda: sin, pruebas });
}
export const configPublica = (_q, res) => res.json({ googleClientId: config.google.clientId || null, asistente: true, ia: iaInfo(), whatsapp: !!config.whatsapp.token, whatsappNumero: config.whatsapp.numero || null, telegram: !!config.telegram.token, telegramBot: config.telegram.usuario });
