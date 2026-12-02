// Cliente de la API pública de catálogo de VTEX (GET /api/catalog_system/pub/products/search).
import { config } from '../config/index.js';
import { robotsPermite } from './adaptadores.js';

const pausa = ms => new Promise(r => setTimeout(r, ms));

function normalizarImagen(u, base) {
  if (!u || typeof u !== 'string') return null;
  try { const x = new URL(u.startsWith('//') ? `https:${u}` : u, base); x.protocol = 'https:'; return x.toString(); } catch { return null; }
}
/** Convierte un producto VTEX en un objeto plano. Devuelve null si no tiene oferta vigente. */
export function parsearProductoVtex(p, base) {
  const item = p.items?.find(i => i.sellers?.some(s => s.commertialOffer?.Price > 0)) ?? null;
  const oferta = item?.sellers?.find(s => s.commertialOffer?.Price > 0)?.commertialOffer;
  if (!item || !oferta || !p.productName) return null;
  let url = null; try { url = p.link ? new URL(p.link, base).toString() : null; } catch { /* sin enlace */ }
  if (!url) return null;
  return {
    sku: String(item.itemId), nombre: p.productName.trim(), marca: p.brand || null, url,
    imagen: normalizarImagen(item.images?.find(i => i?.imageUrl)?.imageUrl ?? p.items.flatMap(i => i.images ?? []).find(i => i?.imageUrl)?.imageUrl, base),
    precio: Number(oferta.Price), precio_lista: oferta.ListPrice > oferta.Price ? Number(oferta.ListPrice) : null,
    disponible: Number(oferta.AvailableQuantity) > 0, categorias: p.categories ?? [],
  };
}
async function pedir(url) {
  if (!(await robotsPermite(url))) throw new Error('robots.txt no permite esta ruta');
  const r = await fetch(url, { headers: { 'User-Agent': config.worker.userAgent, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = await r.json(); if (!Array.isArray(data)) throw new Error('respuesta inesperada (¿no es VTEX?)');
  return data;
}
/** Busca productos ordenados por mayor descuento (máx. 50 por solicitud, límite de VTEX). */
export async function vtexBuscar(tienda, { ft, fq, orden = 'OrderByBestDiscountDESC', desde = 0, hasta = 49 }) {
  const filtro = [ft ? `ft=${encodeURIComponent(ft)}` : '', fq ? `fq=${encodeURIComponent(fq)}` : ''].filter(Boolean).join('&');
  const url = `${tienda.url_base}/api/catalog_system/pub/products/search?${filtro}&O=${orden}&_from=${desde}&_to=${hasta}`;
  return (await pedir(url)).map(p => parsearProductoVtex(p, tienda.url_base)).filter(Boolean);
}
export async function vtexPorSku(tienda, sku) {
  const url = `${tienda.url_base}/api/catalog_system/pub/products/search?fq=skuId:${encodeURIComponent(sku)}`;
  const p = (await pedir(url))[0]; return p ? parsearProductoVtex(p, tienda.url_base) : null;
}
export { pausa };

/** Árbol de categorías (2 niveles) → [{ nombre, fq }] para recorrer TODO el catálogo por mayor descuento. */
export async function vtexCategorias(tienda) {
  const url = `${tienda.url_base}/api/catalog_system/pub/category/tree/2`;
  if (!(await robotsPermite(url))) throw new Error('robots.txt no permite el árbol de categorías');
  const r = await fetch(url, { headers: { 'User-Agent': config.worker.userAgent, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const out = []; for (const c of await r.json()) {
    if (c.children?.length) c.children.forEach(h => out.push({ nombre: `${c.name} › ${h.name}`, fq: `C:/${c.id}/${h.id}/` })); else out.push({ nombre: c.name, fq: `C:/${c.id}/` });
  }
  return out;
}
