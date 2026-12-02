// Adaptadores por tienda: cada uno devuelve [{ producto_id, precio, precio_lista, disponible }].
import robotsParser from 'robots-parser';
import { config } from '../config/index.js';

const robotsCache = new Map();
export async function robotsPermite(urlStr) {
  const u = new URL(urlStr); const host = u.origin;
  let r = robotsCache.get(host);
  if (!r || Date.now() - r.t > 6 * 3600_000) {
    let txt = '';
    try { const resp = await fetch(`${host}/robots.txt`, { headers: { 'User-Agent': config.worker.userAgent }, signal: AbortSignal.timeout(10000) }); if (resp.ok) txt = await resp.text(); } catch { /* sin robots: se asume permitido */ }
    r = { t: Date.now(), p: robotsParser(`${host}/robots.txt`, txt) }; robotsCache.set(host, r);
  }
  return r.p.isAllowed(urlStr, config.worker.userAgent) !== false;
}
const pausa = ms => new Promise(r => setTimeout(r, ms));

// Tiendas basadas en VTEX: API pública del catálogo (respeta robots.txt y limita la frecuencia, RN07).
export const vtex = {
  async obtener(tienda, productos) {
    const { vtexPorSku, pausa } = await import('./vtex.js');
    const salida = [];
    for (const p of productos) {
      try {
        const r = await vtexPorSku(tienda, p.sku_tienda);
        if (r) salida.push({ producto_id: p.id, precio: r.precio, precio_lista: r.precio_lista, disponible: r.disponible });
      } catch (e) { console.error(`[vtex] ${p.nombre}: ${e.message}`); }
      await pausa(config.worker.pausaMs);
    }
    return salida;
  },
};
// Adaptador de demostración: simula pequeñas variaciones sobre el último precio conocido.
export const demo = {
  async obtener(_tienda, productos) {
    return productos.map(p => ({ producto_id: p.id, precio: Math.round(Number(p.ultimo_precio) * (1 + (Math.random() - 0.5) * 0.02) * 100) / 100, precio_lista: null, disponible: true }));
  },
};
// 'html' (Ripley/Falabella): los precios se refrescan volviendo a ejecutar `npm run descubrir` (cron); el worker no los consulta uno a uno.
export const html = { async obtener() { return []; } };
export const ADAPTADORES = { vtex, demo, html };
