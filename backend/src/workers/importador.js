// Importa a la base de datos los productos con mayor descuento de una tienda (datos reales vía API pública).
import { uno, query } from '../models/db.js';
import { vtexBuscar, vtexCategorias, pausa } from './vtex.js';
import { procesarProducto } from '../services/motor.js';
import { config } from '../config/index.js';
import { TIENDAS_REALES, TERMINOS } from '../config/tiendas.js';
import { htmlBuscar } from './html.js';

const CATEGORIAS = [['Tecnología', 'tecnologia'], ['Moda', 'moda'], ['Hogar', 'hogar'], ['Supermercado', 'supermercado'], ['Belleza', 'belleza'], ['Deportes', 'deportes'], ['Herramientas', 'herramientas'], ['Juguetes', 'juguetes'], ['Otras', 'otras']];
const REGLAS = [
  ['deportes', /zapatill|running|bicicleta|fitness|deporte|futbol|trekking/], ['tecnologia', /televis|\btv\b|laptop|celular|smartphone|audifon|tablet|computad|monitor|consola|parlante|c[aá]mara/],
  ['hogar', /refriger|lavadora|secadora|cocina|licuadora|freidora|microondas|colch|mueble|sof[aá]|aspirador|hervidor/], ['moda', /casaca|polo|jean|vestido|camisa|chompa|pantal[oó]n|ropa|zapato|sandalia/],
  ['belleza', /perfume|maquillaje|crema|shampoo|belleza/], ['juguetes', /juguete|lego|mu[ñn]eca|peluche/], ['herramientas', /taladro|herramienta|soldadora|sierra/], ['supermercado', /arroz|aceite|leche|supermercado|bebida/],
];
export const clasificar = p => { const t = `${p.nombre} ${p.categorias.join(' ')}`.toLowerCase(); return REGLAS.find(([, re]) => re.test(t))?.[0] ?? 'otras'; };
export const claveComparacion = p => `${(p.marca || '').toLowerCase()}-${p.nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, '').split(' ').filter(w => w.length > 2 && w !== (p.marca || '').toLowerCase()).slice(0, 4).join('-')}`;

export async function asegurarBase(tienda) {
  for (const [nombre, slug] of CATEGORIAS) await query('INSERT INTO categorias (nombre, slug) VALUES ($1,$2) ON CONFLICT DO NOTHING', [nombre, slug]);
  return uno(`INSERT INTO tiendas (nombre, url_base, adaptador) VALUES ($1,$2,$3)
    ON CONFLICT (nombre) DO UPDATE SET url_base = EXCLUDED.url_base, adaptador = EXCLUDED.adaptador, activa = TRUE RETURNING *`, [tienda.nombre, tienda.url_base, tienda.adaptador === 'propio' ? 'html' : tienda.adaptador ?? 'vtex']);
}
export async function guardarProducto(t, p) {
  const cat = await uno('SELECT id FROM categorias WHERE slug = $1', [clasificar(p)]);
  const fila = await uno(`INSERT INTO productos (tienda_id, categoria_id, nombre, marca, clave_comparacion, url, imagen_url, sku_tienda)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (url) DO UPDATE SET nombre = EXCLUDED.nombre, imagen_url = COALESCE(EXCLUDED.imagen_url, productos.imagen_url), sku_tienda = EXCLUDED.sku_tienda
    RETURNING id`, [t.id, cat.id, p.nombre, p.marca, claveComparacion(p), p.url, p.imagen, p.sku]);
  const ult = await uno('SELECT precio, capturado_en FROM precios_historial WHERE producto_id = $1 ORDER BY capturado_en DESC LIMIT 1', [fila.id]);
  const repetida = ult && Number(ult.precio) === p.precio && Date.now() - new Date(ult.capturado_en).getTime() < 20 * 60_000;
  if (!repetida) await query('INSERT INTO precios_historial (producto_id, precio, precio_lista, disponible) VALUES ($1,$2,$3,$4)', [fila.id, p.precio, p.precio_lista, p.disponible]);
  return fila.id;
}
export async function importarDescuentos(tienda, { terminos = [], categorias = [], minDescuento = config.importar.descuentoMin, minPrecio = config.importar.precioMin, paginas = 1, porPagina = 50, buscar = vtexBuscar, log = () => {} } = {}) {
  const t = await asegurarBase(tienda); const vistos = new Set(); let importados = 0, errores = 0;
  const consultas = [...categorias.map(c => ({ etiqueta: c.nombre, fq: c.fq })), ...terminos.map(ft => ({ etiqueta: `"${ft}"`, ft }))];
  for (const q of consultas) {
    let propios = 0;
    try {
      for (let pag = 0; pag < paginas; pag++) {
        const lista = await buscar(t, { ft: q.ft, fq: q.fq, desde: pag * porPagina, hasta: pag * porPagina + porPagina - 1 });
        let buenos = 0;
        for (const p of lista) {
          if (vistos.has(p.url) || !p.disponible || !p.precio_lista || p.precio < minPrecio) continue;
          if ((1 - p.precio / p.precio_lista) * 100 < minDescuento) continue;
          buenos++; vistos.add(p.url); await procesarProducto(await guardarProducto(t, p)); importados++; propios++;
        }
        if (lista.length < porPagina || buenos === 0) break; // ordenado por mayor descuento: si ya no hay buenos, no hay más
        await pausa(config.worker.pausaMs);
      }
      if (propios) log(`  ${t.nombre} · ${q.etiqueta}: ${propios} productos`);
    } catch (e) { errores++; log(`  ${t.nombre} · ${q.etiqueta}: ${e.message}`); }
    await pausa(config.worker.pausaMs);
  }
  return { tienda: t.nombre, importados, errores };
}
export async function probarTienda(tienda, buscar = vtexBuscar) {
  try { const l = await buscar(tienda, { ft: 'zapatillas', hasta: 4 }); return { ok: true, productos: l.length, ejemplo: l[0] ? `${l[0].nombre} · S/ ${l[0].precio}` : '—' }; }
  catch (e) { return { ok: false, error: e.message }; }
}

/** Prueba e importa todas las tiendas. modo 'rapido' (primera carga) o 'completo' (todas las categorías, varias páginas). */
export async function importarTodo({ modo = 'completo', terminos = TERMINOS, minDescuento = config.importar.descuentoMin, log = console.log } = {}) {
  let importados = 0; const tiendas = [];
  for (const t of TIENDAS_REALES) {
    const html = t.adaptador === 'html'; const buscar = html ? htmlBuscar : undefined; const p = await probarTienda(t, buscar);
    if (!p.ok) { log(`✗ ${t.nombre}: ${p.error}`); tiendas.push({ tienda: t.nombre, ok: false, error: p.error }); continue; }
    log(`• ${t.nombre}: conectada (${p.ejemplo})`);
    let categorias = []; if (!html && modo === 'completo') { try { categorias = (await vtexCategorias(t)).slice(0, 120); log(`  ${categorias.length} categorías`); } catch (e) { log(`  sin árbol de categorías (${e.message}); uso búsqueda por términos`); } }
    const r = await importarDescuentos(t, { buscar, categorias, terminos: modo === 'rapido' ? terminos.slice(0, html ? 3 : 6) : terminos, minDescuento, paginas: modo === 'rapido' || html ? 1 : 8, log });
    importados += r.importados; tiendas.push({ tienda: t.nombre, ok: true, importados: r.importados }); log(`✓ ${t.nombre}: ${r.importados} productos con descuento`);
  }
  return { importados, tiendas };
}
