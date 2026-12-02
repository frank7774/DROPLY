// Orquesta la detección: analiza un producto, registra la oferta y notifica a los seguidores.
import { uno, todos, query, parametros } from '../models/db.js';
import { analizarProducto, mediana } from './detection.js';
import { enviarCorreo, enviarTelegram, enviarWhatsApp } from './notificador.js';
import { config } from '../config/index.js';
import { chat, iaActiva } from './ia.js';

const ETIQUETA = { liquidacion_real: 'Liquidación real', posible_error_precio: 'Posible error de precio', descuento_aparente: 'Descuento aparente' };
const sol = n => `S/ ${Number(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

async function medianaOtrasTiendas(producto) {
  if (!producto.clave_comparacion) return null;
  const filas = await todos(
    `SELECT DISTINCT ON (p.id) h.precio FROM productos p
       JOIN precios_historial h ON h.producto_id = p.id
      WHERE p.clave_comparacion = $1 AND p.tienda_id <> $2 AND h.disponible
        AND h.capturado_en > NOW() - INTERVAL '30 days'
      ORDER BY p.id, h.capturado_en DESC`, [producto.clave_comparacion, producto.tienda_id]);
  return mediana(filas.map(f => Number(f.precio)));
}

export async function procesarProducto(productoId, ahora = new Date()) {
  const producto = await uno('SELECT * FROM productos WHERE id = $1', [productoId]);
  if (!producto) return null;
  const historial = await todos(
    `SELECT precio, precio_lista, capturado_en FROM precios_historial
      WHERE producto_id = $1 AND disponible AND capturado_en > NOW() - INTERVAL '120 days' ORDER BY capturado_en`, [productoId]);
  if (!historial.length) return null;
  const params = await parametros();
  const a = analizarProducto(historial, { medianaOtras: await medianaOtrasTiendas(producto), ahora, lista: Number(historial.at(-1).precio_lista) || null }, params);
  if (a.tipo === 'sin_oferta') {
    await query(`UPDATE ofertas_detectadas SET estado = 'caducada' WHERE producto_id = $1 AND estado = 'activa'`, [productoId]);
    return null;
  }
  const previa = await uno(`SELECT * FROM ofertas_detectadas WHERE producto_id = $1 AND estado = 'activa' ORDER BY detectada_en DESC LIMIT 1`, [productoId]);
  if (previa && previa.tipo === a.tipo && Math.abs(Number(previa.precio_oferta) - a.precioActual) / a.precioActual < 0.01) return previa;
  await query(`UPDATE ofertas_detectadas SET estado = 'caducada' WHERE producto_id = $1 AND estado = 'activa'`, [productoId]);
  const oferta = await uno(
    `INSERT INTO ofertas_detectadas (producto_id, tipo, precio_oferta, precio_mediana_30d, porcentaje_descuento, puntaje)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, [productoId, a.tipo, a.precioActual, a.mediana30d, Math.max(0, a.descuentoPct), a.puntaje]);
  if (a.tipo !== 'descuento_aparente') await notificarSeguidores(producto, oferta, params); // RN03: el descuento aparente no genera alerta
  return oferta;
}

export async function notificarSeguidores(producto, oferta, params) {
  const seguidores = await todos(
    `SELECT u.id, u.correo, u.telegram_id, u.telefono, u.telefono_verificado, u.whatsapp_activo, u.plan, u.nombre, s.precio_objetivo
       FROM listas_seguimiento s JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.activa AND u.correo_verificado AND s.producto_id = $1`, [producto.id]);
  let enviadas = 0;
  let explicacion = oferta.explicacion;
  if (!explicacion && iaActiva() && seguidores.length) { // una sola explicación por oferta, en lenguaje claro
    try { explicacion = await chat([{ role: 'system', content: 'Explica en una o dos frases cortas, en español de Perú, por qué esta oferta es buena o merece cautela. Usa solo los datos dados, sin inventar.' },
      { role: 'user', content: JSON.stringify({ producto: producto.nombre, tipo: ETIQUETA[oferta.tipo], precio_actual: oferta.precio_oferta, mediana_30_dias: oferta.precio_mediana_30d, descuento_pct: oferta.porcentaje_descuento }) }], { max: 120 });
      await query('UPDATE ofertas_detectadas SET explicacion = $1 WHERE id = $2', [explicacion, oferta.id]); } catch (e) { console.error('[motor] IA sin explicación:', e.message); }
  }
  for (const u of seguidores) {
    const limite = params[`limite_alertas_dia_${u.plan === 'premium' ? 'premium' : 'gratuito'}`] ?? 10; // RN05
    const hoy = await uno(`SELECT COUNT(*)::int AS n FROM notificaciones WHERE usuario_id = $1 AND enviada_en > NOW() - INTERVAL '1 day'`, [u.id]);
    if (hoy.n >= limite) continue;
    const objetivo = u.precio_objetivo != null && Number(oferta.precio_oferta) <= Number(u.precio_objetivo);
    const mensaje = `${objetivo ? '🎯 Alcanzó tu precio objetivo' : '🔥 ' + ETIQUETA[oferta.tipo]}: ${producto.nombre}\n` +
      `Ahora ${sol(oferta.precio_oferta)} (−${Number(oferta.porcentaje_descuento).toFixed(0)} % vs. mediana de 30 días ${sol(oferta.precio_mediana_30d)})${explicacion ? `\n💡 ${explicacion}` : ''}\n${producto.url}\nPregúntame lo que quieras por aquí 😊`;
    const canales = [['correo', () => enviarCorreo(u.correo, `Droply · ${producto.nombre}`, mensaje)]];
    if (u.telegram_id) canales.push(['telegram', () => enviarTelegram(u.telegram_id, mensaje)]);
    if (u.whatsapp_activo && u.telefono_verificado && u.telefono) canales.push(['whatsapp', () => enviarWhatsApp(u.telefono, mensaje)]);
    for (const [canal, enviar] of canales) {
      try { await enviar(); await query('INSERT INTO notificaciones (usuario_id, oferta_id, producto_id, canal, mensaje) VALUES ($1,$2,$3,$4,$5)', [u.id, oferta.id, producto.id, canal, mensaje]); enviadas++; }
      catch (err) { console.error(`No se pudo enviar por ${canal}:`, err.message); }
    }
  }
  return enviadas;
}
export const _config = config;
