import { todos, uno } from './db.js';

export const SELECT_PRODUCTO = `
  SELECT p.id, p.nombre, p.marca, p.url, p.imagen_url, p.clave_comparacion, t.id AS tienda_id, t.nombre AS tienda,
         c.nombre AS categoria, c.slug AS categoria_slug,
         u.precio AS precio_actual, u.precio_lista, CASE WHEN u.precio_lista > u.precio THEN ROUND(((1 - u.precio / u.precio_lista) * 100)::numeric, 1) END AS descuento_anunciado_pct, u.disponible, u.capturado_en AS verificada_en,
         s.mediana_30d, s.minimo_90d,
         o.id AS oferta_id, o.tipo AS oferta_tipo, o.porcentaje_descuento AS descuento_pct, o.puntaje
    FROM productos p
    JOIN tiendas t ON t.id = p.tienda_id
    JOIN categorias c ON c.id = p.categoria_id
    JOIN LATERAL (SELECT precio, precio_lista, disponible, capturado_en FROM precios_historial WHERE producto_id = p.id ORDER BY capturado_en DESC LIMIT 1) u ON TRUE
    LEFT JOIN LATERAL (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY precio) FILTER (WHERE capturado_en > NOW() - INTERVAL '30 days') AS mediana_30d,
                              MIN(precio) FILTER (WHERE capturado_en > NOW() - INTERVAL '90 days') AS minimo_90d
                         FROM precios_historial WHERE producto_id = p.id) s ON TRUE
    LEFT JOIN LATERAL (SELECT id, tipo, porcentaje_descuento, puntaje FROM ofertas_detectadas WHERE producto_id = p.id AND estado = 'activa' ORDER BY detectada_en DESC LIMIT 1) o ON TRUE`;

const proxy = r => (r.imagen_url ? `/api/v1/productos/${r.id}/imagen` : null);
const num = r => r && ({ ...r, imagen_directa: r.imagen_url || null, imagen_url: proxy(r), precio_actual: +r.precio_actual, precio_lista: r.precio_lista && +r.precio_lista, descuento_anunciado_pct: r.descuento_anunciado_pct != null ? +r.descuento_anunciado_pct : null, mediana_30d: r.mediana_30d && +r.mediana_30d, minimo_90d: r.minimo_90d && +r.minimo_90d, descuento_pct: r.descuento_pct != null ? +r.descuento_pct : null });

export async function buscarProductos({ q, categoria, tienda, min, max, soloOfertas, conDescuento, destacado, orden, limite = 24, pagina = 1 }) {
  const w = [], p = [];
  if (q) { p.push(`%${q}%`); w.push(`(p.nombre ILIKE $${p.length} OR p.marca ILIKE $${p.length})`); }
  if (categoria) { p.push(categoria); w.push(`c.slug = $${p.length}`); }
  if (tienda) { p.push(tienda); w.push(`t.id = $${p.length}`); }
  if (min != null) { p.push(min); w.push(`u.precio >= $${p.length}`); }
  if (max != null) { p.push(max); w.push(`u.precio <= $${p.length}`); }
  if (soloOfertas) w.push(`o.id IS NOT NULL AND o.tipo <> 'descuento_aparente'`);
  if (conDescuento) w.push(`((o.id IS NOT NULL AND o.tipo <> 'descuento_aparente') OR (u.precio_lista IS NOT NULL AND u.precio_lista >= u.precio / 0.8))`);
  if (destacado) w.push(`p.imagen_url IS NOT NULL AND u.disponible AND u.capturado_en > NOW() - INTERVAL '72 hours' AND u.precio >= 20 AND COALESCE(o.porcentaje_descuento, 0) <= 85 AND COALESCE((1 - u.precio / NULLIF(u.precio_lista, 0)) * 100, 0) <= 85`);
  const ord = { precio_asc: 'u.precio ASC', precio_desc: 'u.precio DESC', descuento: 'GREATEST(COALESCE(o.porcentaje_descuento, 0), COALESCE((1 - u.precio / NULLIF(u.precio_lista, 0)) * 100, 0)) DESC', nombre: 'p.nombre ASC' }[orden] || 'o.puntaje DESC NULLS LAST, p.nombre ASC';
  p.push(limite, (pagina - 1) * limite);
  const where = w.length ? 'WHERE ' + w.join(' AND ') : '';
  const filas = await todos(`${SELECT_PRODUCTO} ${where} ORDER BY ${ord} LIMIT $${p.length - 1} OFFSET $${p.length}`, p);
  return filas.map(num);
}
export const productoPorId = async id => num(await uno(`${SELECT_PRODUCTO} WHERE p.id = $1`, [id]));
export const comparacion = async (clave, excluirId) => clave ? (await todos(`${SELECT_PRODUCTO} WHERE p.clave_comparacion = $1 AND p.id <> $2 ORDER BY u.precio`, [clave, excluirId])).map(num) : [];

export async function feedOfertas({ tipo, categoria, orden, limite = 30, horasConfirmar = 24 }) {
  const w = [`o.estado = 'activa'`], p = [];
  if (tipo) { p.push(tipo); w.push(`o.tipo = $${p.length}`); } else w.push(`o.tipo <> 'descuento_aparente'`);
  if (categoria) { p.push(categoria); w.push(`c.slug = $${p.length}`); }
  p.push(horasConfirmar, limite);
  const ord = orden === 'descuento' ? 'o.porcentaje_descuento DESC' : orden === 'reciente' ? 'o.detectada_en DESC' : 'o.puntaje DESC NULLS LAST, o.porcentaje_descuento DESC';
  return (await todos(
    `SELECT o.id, p.id AS producto_id, p.nombre AS producto, p.marca, p.imagen_url, p.url, t.nombre AS tienda, c.nombre AS categoria, c.slug AS categoria_slug, o.tipo,
            o.precio_oferta::float AS precio_oferta, o.precio_mediana_30d::float AS precio_mediana_30d, o.porcentaje_descuento::float AS descuento_pct,
            o.puntaje, o.detectada_en, u.capturado_en AS verificada_en, (u.capturado_en < NOW() - make_interval(hours => $${p.length - 1})) AS por_confirmar
       FROM ofertas_detectadas o
       JOIN productos p ON p.id = o.producto_id JOIN tiendas t ON t.id = p.tienda_id JOIN categorias c ON c.id = p.categoria_id
       JOIN LATERAL (SELECT capturado_en FROM precios_historial WHERE producto_id = p.id ORDER BY capturado_en DESC LIMIT 1) u ON TRUE
      WHERE ${w.join(' AND ')} ORDER BY ${ord} LIMIT $${p.length}`, p)).map(r => ({ ...r, imagen_directa: r.imagen_url || null, imagen_url: r.imagen_url ? `/api/v1/productos/${r.producto_id}/imagen` : null }));
}
