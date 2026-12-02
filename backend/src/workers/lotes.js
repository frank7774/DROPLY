// Trabajo por lotes con presupuesto de tiempo y cursor en BD: pensado para funciones serverless (Vercel Cron / GitHub Actions).
import { uno, query, todos } from '../models/db.js';
import { config } from '../config/index.js';
import { TIENDAS_REALES, TERMINOS } from '../config/tiendas.js';
import { asegurarBase, importarDescuentos } from './importador.js';
import { vtexCategorias, vtexPorSku, pausa } from './vtex.js';
import { htmlBuscar } from './html.js';
import { registrarCaptura } from './colector.js';

const leer = async k => (await uno('SELECT valor FROM configuracion WHERE clave = $1', [k]))?.valor ?? null;
const guardar = (k, v) => query('INSERT INTO configuracion (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = NOW()', [k, String(v)]);

async function planDe(t) {
  if (t.adaptador === 'html') return { buscar: htmlBuscar, categorias: [], terminos: TERMINOS.slice(0, 6) };
  const clave = `CATS_${t.nombre}`; let c = JSON.parse((await leer(clave)) || 'null');
  if (!c || Date.now() - c.t > 24 * 3600_000) { try { c = { t: Date.now(), lista: (await vtexCategorias(t)).slice(0, 120) }; } catch { c = { t: Date.now(), lista: [] }; } await guardar(clave, JSON.stringify(c)); }
  return { buscar: undefined, categorias: c.lista, terminos: TERMINOS };
}
/** Importa productos con descuento retomando donde quedó la última vez (tienda → categoría). Devuelve el avance. */
export async function importarLote({ presupuestoMs = 40000, log = () => {}, paginas = 5, tiendas = TIENDAS_REALES } = {}) {
  const inicio = Date.now(); const res = { importados: 0, consultas: 0, vueltas: 0 };
  let cur = JSON.parse((await leer('IMPORT_CURSOR')) || '{"k":0,"j":0,"f":0}');
  while (Date.now() - inicio < presupuestoMs - 8000 && res.consultas < 400) {
    const def = tiendas[cur.k % tiendas.length]; const t = await asegurarBase(def); const plan = await planDe(def);
    const todas = [...plan.categorias.map(c => ({ etiqueta: c.nombre, fq: c.fq })), ...plan.terminos.map(ft => ({ etiqueta: `"${ft}"`, ft }))];
    if (cur.j >= todas.length || cur.f >= 3) { const k = cur.k + 1; if (k >= tiendas.length) res.vueltas++; cur = { k: k % tiendas.length, j: 0, f: 0 }; await guardar('IMPORT_CURSOR', JSON.stringify(cur)); if (res.vueltas > 0 && res.consultas === 0) break; continue; }
    const q = todas[cur.j];
    const r = await importarDescuentos({ ...def, id: t.id }, { terminos: q.ft ? [q.ft] : [], categorias: q.fq ? [{ nombre: q.etiqueta, fq: q.fq }] : [], paginas, buscar: plan.buscar, log });
    res.importados += r.importados; res.consultas++; cur.j++; cur.f = r.errores && !r.importados ? cur.f + 1 : 0; // 3 fallos seguidos → se salta la tienda
    await guardar('IMPORT_CURSOR', JSON.stringify(cur));
  }
  return { ...res, cursor: cur, ms: Date.now() - inicio };
}
/** Vuelve a consultar el precio de los productos con la captura más antigua (mantiene al día el historial y retira lo que desapareció). */
export async function refrescarPrecios({ presupuestoMs = 40000, log = () => {} } = {}) {
  const inicio = Date.now(); const res = { revisados: 0, actualizados: 0, descartados: 0, no_disponibles: 0 };
  const filas = await todos(`SELECT p.id, p.sku_tienda, t.id AS tienda_id, t.nombre AS tienda, t.url_base FROM productos p JOIN tiendas t ON t.id = p.tienda_id
    JOIN LATERAL (SELECT capturado_en FROM precios_historial WHERE producto_id = p.id ORDER BY capturado_en DESC LIMIT 1) u ON TRUE
    WHERE t.activa AND t.adaptador = 'vtex' AND p.sku_tienda IS NOT NULL AND u.capturado_en < NOW() - INTERVAL '30 minutes' ORDER BY u.capturado_en ASC LIMIT 400`);
  for (const f of filas) {
    if (Date.now() - inicio > presupuestoMs - 6000) break;
    const t = { id: f.tienda_id, nombre: f.tienda, url_base: f.url_base };
    try {
      const r = await vtexPorSku(t, f.sku_tienda);
      if (!r) { await query('INSERT INTO precios_historial (producto_id, precio, disponible) SELECT producto_id, precio, FALSE FROM precios_historial WHERE producto_id = $1 ORDER BY capturado_en DESC LIMIT 1', [f.id]); res.no_disponibles++; }
      else {
        const x = await registrarCaptura(f.id, { precio: r.precio, precio_lista: r.precio_lista, disponible: r.disponible }, { verificar: async () => { await pausa(config.worker.esperaVerificacionMs); const z = await vtexPorSku(t, f.sku_tienda); return z && { precio: z.precio, disponible: z.disponible }; } });
        if (x.estado === 'registrada') res.actualizados++; else res.descartados++;
      }
    } catch (e) { log(`[precios] ${f.id}: ${e.message}`); }
    res.revisados++; await pausa(config.worker.pausaMs);
  }
  return { ...res, pendientes: Math.max(0, filas.length - res.revisados), ms: Date.now() - inicio };
}
