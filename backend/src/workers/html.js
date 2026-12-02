// Adaptador EXPERIMENTAL para tiendas sin API pública (Ripley, Falabella): lee el JSON incrustado en la página de listado
// (__NEXT_DATA__ / JSON-LD) y, si no hay, usa el DOM. Las estructuras exactas pueden cambiar: pruébalo con `npm run descubrir -- --probe`.
import * as cheerio from 'cheerio';
import { config } from '../config/index.js';
import { robotsPermite } from './adaptadores.js';

const num = v => { if (Array.isArray(v)) v = v[0]; if (typeof v === 'number') return v; if (typeof v === 'string') { const n = Number(v.replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; } return null; };
const nombreDe = o => [o.displayName, o.productName, o.name, o.title].find(x => typeof x === 'string' && x.trim().length > 5);
function imagenDe(o) {
  const c = o.mediaUrls ?? o.images ?? o.imageUrls ?? o.image ?? o.imageUrl ?? o.thumbnail ?? o.thumbnails ?? o.media;
  const x = Array.isArray(c) ? c[0] : c; const u = typeof x === 'string' ? x : x?.url ?? x?.src ?? x?.href;
  return typeof u === 'string' ? (u.startsWith('//') ? `https:${u}` : u.replace(/^http:/, 'https:')) : null;
}
function preciosDe(o) {
  const cand = []; // [valor, esLista]
  if (Array.isArray(o.prices)) o.prices.forEach(p => { const v = num(p.price ?? p.value ?? p.amount); if (v) cand.push([v, !!p.crossed || /normal|list|old|original/i.test(`${p.type} ${p.label}`)]); });
  else if (o.prices && typeof o.prices === 'object') {
    for (const [k, v] of Object.entries(o.prices)) { const n = num(v); if (n) cand.push([n, /list|normal|old|original/i.test(k), /card|tarjeta/i.test(k)]); }
  }
  for (const [k, esLista] of [['listPrice', true], ['normalPrice', true], ['originalPrice', true], ['offerPrice', false], ['internetPrice', false], ['salePrice', false], ['price', false]]) { const n = num(o[k]); if (n) cand.push([n, esLista]); }
  if (o.offers) { const of = Array.isArray(o.offers) ? o.offers[0] : o.offers; const n = num(of?.price ?? of?.lowPrice); if (n) cand.push([n, false]); }
  const venta = cand.filter(c => !c[1] && !c[2]).map(c => c[0]); const lista = cand.filter(c => c[1]).map(c => c[0]);
  const precio = venta.length ? Math.min(...venta) : null; if (!precio) return null;
  const l = lista.length ? Math.max(...lista) : null; return { precio, precio_lista: l && l > precio ? l : null };
}
/** Recorre cualquier JSON y extrae objetos con pinta de producto (nombre + imagen + precio). */
export function extraerDeJson(raiz, base, max = 120) {
  const out = [], vistos = new Set();
  (function ir(o, d) {
    if (!o || typeof o !== 'object' || d > 14 || out.length >= max) return;
    if (!Array.isArray(o)) {
      const nombre = nombreDe(o), img = imagenDe(o), pr = nombre && img ? preciosDe(o) : null;
      const href = o.url ?? o.link ?? o.fullUrl ?? o.productUrl ?? o.slug;
      if (nombre && img && pr && typeof href === 'string') {
        let url = null; try { url = new URL(href, base).toString(); } catch { /* ignorar */ }
        if (url && !vistos.has(url)) { vistos.add(url); out.push({ sku: String(o.productId ?? o.id ?? o.sku ?? url.split('/').filter(Boolean).pop()), nombre: nombre.trim(), marca: o.brand?.name ?? o.brand ?? o.brandName ?? null, url, imagen: img, ...pr, disponible: o.available !== false && o.isAvailable !== false, categorias: [] }); }
      }
    }
    for (const v of Array.isArray(o) ? o : Object.values(o)) ir(v, d + 1);
  })(raiz, 0);
  return out;
}
export function extraerDeHtml(html, base) {
  const $ = cheerio.load(html); const bloques = [];
  const nd = $('script#__NEXT_DATA__').html(); if (nd) { try { bloques.push(JSON.parse(nd)); } catch { /* ignorar */ } }
  $('script[type="application/ld+json"]').each((_, el) => { try { bloques.push(JSON.parse($(el).html())); } catch { /* ignorar */ } });
  for (const b of bloques) { const r = extraerDeJson(b, base); if (r.length) return r; }
  const salida = []; // respaldo: tarjetas con imagen y precio "S/ 123"
  $('a[href]').each((_, a) => {
    const img = $(a).find('img').first(); const src = img.attr('src') || img.attr('data-src') || img.attr('srcset')?.split(' ')[0];
    const precios = ($(a).text().match(/S\/\s?[\d.,]+/g) || []).map(num); const nombre = (img.attr('alt') || $(a).attr('title') || '').trim();
    if (!src || !precios.length || nombre.length < 6) return;
    const precio = Math.min(...precios), lista = Math.max(...precios);
    try { salida.push({ sku: $(a).attr('href'), nombre, marca: null, url: new URL($(a).attr('href'), base).toString(), imagen: new URL(src, base).toString(), precio, precio_lista: lista > precio ? lista : null, disponible: true, categorias: [] }); } catch { /* ignorar */ }
  });
  return salida;
}
const PLANTILLAS = { Falabella: ft => `https://www.falabella.com.pe/falabella-pe/search?Ntt=${encodeURIComponent(ft)}`, Ripley: ft => `https://simple.ripley.com.pe/search/${encodeURIComponent(ft)}` };
export async function htmlBuscar(tienda, { ft }) {
  const plantilla = PLANTILLAS[tienda.nombre] ?? (t => `${tienda.url_base}/search?q=${encodeURIComponent(t)}`); const url = plantilla(ft);
  if (!(await robotsPermite(url))) throw new Error('robots.txt no permite esta ruta');
  const r = await fetch(url, { headers: { 'User-Agent': config.worker.userAgent, Accept: 'text/html', 'Accept-Language': 'es-PE' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const lista = extraerDeHtml(await r.text(), tienda.url_base); if (!lista.length) throw new Error('no se encontraron productos en el HTML (la tienda puede cargarlos con JavaScript)');
  return lista;
}
