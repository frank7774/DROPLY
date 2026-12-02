// Asistente de Droply: responde dudas sobre ofertas y productos (web y WhatsApp). Con IA gratuita si está configurada; si no, en modo básico.
import { todos, uno, query } from '../models/db.js';
import { buscarProductos, feedOfertas } from '../models/consultas.js';
import { chat, iaActiva } from './ia.js';
import { config } from '../config/index.js';

const sol = n => `S/ ${Number(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const PARADAS = new Set('hola buenas buenos dias tardes noches quiero busco necesito hay tienen tiene cuanto cuesta precio precios que cual cuales para con sin una unos unas los las del por favor oferta ofertas descuento descuentos barato baratos barata mejor mejores sobre algo algun alguna como donde esta estan puedo puede ayuda ayudame dime dame muestrame y o de la el en un es son me mi'.split(' '));
const limpiar = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const claves = t => [...new Set(limpiar(t).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !PARADAS.has(w)))].slice(0, 4);
const resumen = p => ({ id: p.id, nombre: p.nombre, tienda: p.tienda, precio: p.precio_actual ?? p.precio_oferta, antes: p.mediana_30d || p.precio_lista || null, descuento: Math.round(p.descuento_pct ?? p.descuento_anunciado_pct ?? 0), tipo: p.oferta_tipo || p.tipo || null, url: `${config.webUrl}/producto/${p.id ?? p.producto_id}` });

export async function contexto(texto, usuarioId) {
  const encontrados = new Map();
  for (const k of claves(texto)) for (const p of await buscarProductos({ q: k, orden: 'descuento', limite: 4 })) encontrados.set(p.id, p);
  const ofertas = (await feedOfertas({ limite: 5 })).map(o => ({ id: o.producto_id, nombre: o.producto, tienda: o.tienda, precio_oferta: o.precio_oferta, mediana_30d: o.precio_mediana_30d, descuento_pct: o.descuento_pct, tipo: o.tipo }));
  const seguidos = usuarioId ? await todos(`SELECT p.id, p.nombre, t.nombre AS tienda, s.precio_objetivo::float AS objetivo, u.precio::float AS precio_actual FROM listas_seguimiento s JOIN productos p ON p.id = s.producto_id JOIN tiendas t ON t.id = p.tienda_id
     JOIN LATERAL (SELECT precio FROM precios_historial WHERE producto_id = p.id ORDER BY capturado_en DESC LIMIT 1) u ON TRUE WHERE s.usuario_id = $1 AND s.activa LIMIT 8`, [usuarioId]) : [];
  return { encontrados: [...encontrados.values()].slice(0, 6), ofertas, seguidos };
}
const SISTEMA = `Eres "Droply", el asistente de una plataforma peruana que detecta ofertas reales en tiendas en línea (Oechsle, Promart, Plaza Vea, Wong, Metro, Ripley, Falabella).
Responde en español de Perú, breve (máx. 5 líneas), amable y claro. Usa SOLO los datos del CONTEXTO: nunca inventes productos, precios ni descuentos. Si no hay datos, dilo y sugiere buscar en la web.
Explica los términos si hace falta: "liquidación real" = al menos 15 % bajo la mediana de 30 días; "posible error de precio" = caída de 50 % o más y mucho más barato que en otras tiendas; "descuento aparente" = antes lo subieron.
Recuerda que el precio final y el stock los confirma la tienda. No des consejos financieros. Incluye el enlace del producto cuando recomiendes uno. Droply no vende ni cobra: lleva a la tienda oficial.`;

function basico(texto, ctx) {
  const t = limpiar(texto);
  if (/^(hola|buenas|buenos|hey|hi)\b/.test(t) && claves(texto).length === 0) return '¡Hola! Soy el asistente de Droply 👋 Pregúntame por un producto (ej. "zapatillas Nike") o escribe "ofertas" para ver las mejores rebajas de hoy.';
  const lista = ctx.encontrados.length ? ctx.encontrados.map(resumen) : ctx.ofertas.map(o => resumen({ ...o, precio_actual: o.precio_oferta }));
  if (!lista.length) return 'Aún no tengo productos cargados. Vuelve en unos minutos o revisa la web de Droply.';
  const cab = ctx.encontrados.length ? 'Esto encontré:' : 'Estas son las mejores rebajas ahora:';
  return `${cab}\n${lista.slice(0, 4).map((p, i) => `${i + 1}. ${p.nombre} (${p.tienda}) — ${sol(p.precio)}${p.descuento ? ` (−${p.descuento} %)` : ''}\n   ${p.url}`).join('\n')}\nEl precio final y el stock los confirma la tienda.`;
}
export async function responder({ usuarioId = null, texto, historial = [], canal = 'web' }) {
  const ctx = await contexto(texto, usuarioId);
  const productos = (ctx.encontrados.length ? ctx.encontrados.map(resumen) : ctx.ofertas.map(o => resumen({ ...o, precio_actual: o.precio_oferta }))).slice(0, 4);
  let respuesta, modo = 'basico';
  if (iaActiva()) {
    try {
      const datos = JSON.stringify({ productos_encontrados: ctx.encontrados.map(resumen), mejores_ofertas_ahora: ctx.ofertas.map(o => resumen({ ...o, precio_actual: o.precio_oferta })), productos_que_sigue_el_usuario: ctx.seguidos });
      respuesta = await chat([{ role: 'system', content: `${SISTEMA}\nCONTEXTO: ${datos}` }, ...historial.slice(-6).map(h => ({ role: h.rol === 'asistente' ? 'assistant' : 'user', content: String(h.texto).slice(0, 500) })), { role: 'user', content: texto.slice(0, 500) }]);
      modo = 'ia';
    } catch (e) { console.error('[asistente] IA no disponible:', e.message); }
  }
  respuesta ??= basico(texto, ctx);
  if (usuarioId) await query(`INSERT INTO mensajes_asistente (usuario_id, canal, rol, texto) VALUES ($1,$2,'usuario',$3), ($1,$2,'asistente',$4)`, [usuarioId, canal, texto.slice(0, 500), respuesta]).catch(() => {});
  return { respuesta, productos, modo };
}
export async function historialDe(usuarioId, canal = 'whatsapp') {
  return (await todos('SELECT rol, texto FROM mensajes_asistente WHERE usuario_id = $1 AND canal = $2 ORDER BY creado_en DESC LIMIT 6', [usuarioId, canal])).reverse();
}
/** Mensaje entrante de WhatsApp (el usuario escribe primero → ventana de 24 h para responder con texto libre). */
export async function procesarMensajeWhatsApp(from, texto) {
  const u = await uno('SELECT * FROM usuarios WHERE telefono = $1 AND telefono_verificado', [from]);
  if (!u) return 'Hola 👋 Este número aún no está vinculado a una cuenta de Droply. Regístrate en la web y verifica tu celular para recibir alertas y consultar aquí.';
  if (/^\s*(baja|stop|parar|cancelar)\s*$/i.test(texto)) { await query('UPDATE usuarios SET whatsapp_activo = FALSE WHERE id = $1', [u.id]); return 'Listo: dejaste de recibir alertas por WhatsApp. Escribe ALTA cuando quieras reactivarlas.'; }
  if (/^\s*alta\s*$/i.test(texto)) { await query('UPDATE usuarios SET whatsapp_activo = TRUE WHERE id = $1', [u.id]); return '¡Alertas por WhatsApp reactivadas! 🔔'; }
  return (await responder({ usuarioId: u.id, texto, historial: await historialDe(u.id), canal: 'whatsapp' })).respuesta;
}
