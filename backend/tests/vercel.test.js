// Simula el despliegue en Vercel: la función api/index.js recibe todas las rutas /api/*, con arranque perezoso, cron protegido y lotes con cursor.
process.env.WORKER_PAUSA_MS = '0'; process.env.ESPERA_VERIFICACION_MS = '0';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import handler from '../../api/index.js';
import { pool, limpiarUrl } from '../src/models/db.js';
import { config } from '../src/config/index.js';
import { importarLote, refrescarPrecios } from '../src/workers/lotes.js';

const skip = !process.env.DATABASE_URL && 'define DATABASE_URL';
const fn = http.createServer((req, res) => handler(req, res)); // = Vercel: cualquier /api/* → la función
const arbol = [{ id: 1, name: 'Tecnología', children: [{ id: 11, name: 'Audio' }, { id: 12, name: 'TV' }] }, { id: 2, name: 'Moda', children: [] }];
const prod = (id, precio, lista) => ({ productId: id, productName: `Producto Lote ${id}`, brand: 'Marca', link: `/p/${id}`, categories: ['/Tecnologia/'], items: [{ itemId: id, images: [{ imageUrl: `//cdn.mock/${id}.jpg` }], sellers: [{ commertialOffer: { Price: precio, ListPrice: lista, AvailableQuantity: 4 } }] }] });
let precioActual = 100;
const tienda = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/robots.txt') { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  if (u.pathname.includes('/category/tree')) return res.end(JSON.stringify(arbol));
  if (u.searchParams.get('fq')?.startsWith('skuId:')) return res.end(JSON.stringify([prod('7001', precioActual, 300)]));
  const fq = u.searchParams.get('fq') || '';
  const from = Number(u.searchParams.get('_from')), to = Number(u.searchParams.get('_to')); // VTEX: hasta 50 por página
  const todos = fq === 'C:/1/11/' ? [prod('7001', 100, 300), prod('7002', 120, 400), prod('7003', 150, 500), prod('7004', 50, 90), prod('7005', 90, 300), prod('7006', 200, 700)]
    : fq === 'C:/1/12/' ? Array.from({ length: 120 }, (_, i) => prod(String(8000 + i), 100 + i, 400 + i)) : []; // categoría grande: 3 páginas
  res.end(JSON.stringify(todos.slice(from, to + 1)));
});
after(async () => { fn.close(); tienda.close(); await pool.end(); });
const get = async (url, headers) => { const r = await fetch(`http://localhost:${fn.address().port}${url}`, { headers }); return { status: r.status, data: await r.json().catch(() => null) }; };

test('limpiarUrl quita sslmode (para proveedores con certificados propios)', () => {
  assert.equal(limpiarUrl('postgres://u:p@h.neon.tech/db?sslmode=require&pgbouncer=true'), 'postgres://u:p@h.neon.tech/db?pgbouncer=true');
  assert.equal(limpiarUrl('no es una url'), 'no es una url');
});
test('función serverless: salud, API pública y 404 de la API', { skip }, async () => {
  await new Promise(r => fn.listen(0, r));
  const salud = (await get('/api/v1/salud')).data; assert.equal(salud.ok, true); assert.equal(salud.servicio, 'droply-api');
  const p = await get('/api/v1/productos?limite=2'); assert.equal(p.status, 200); assert.equal(p.data.length, 2);
  assert.equal((await get('/api/v1/no-existe')).status, 404);
});
test('cron protegido por CRON_SECRET', { skip }, async () => {
  const antes = config.cronSecret; config.cronSecret = '';
  assert.equal((await get('/api/v1/cron/precios')).status, 503);
  config.cronSecret = 's3creto';
  assert.equal((await get('/api/v1/cron/precios')).status, 401);
  assert.equal((await get('/api/v1/cron/importar', { Authorization: 'Bearer mala' })).status, 401);
  const ok = await get('/api/v1/cron/precios?ms=10000', { Authorization: 'Bearer s3creto' });
  assert.equal(ok.status, 200); assert.equal(typeof ok.data.revisados, 'number');
  config.cronSecret = antes;
});
test('importarLote: recorre categorías con paginación, guarda cursor y es repetible', { skip }, async () => {
  await new Promise(r => tienda.listen(0, r)); const def = { nombre: 'TiendaLote', url_base: `http://localhost:${tienda.address().port}`, adaptador: 'vtex' };
  await pool.query(`DELETE FROM configuracion WHERE clave IN ('IMPORT_CURSOR','CATS_TiendaLote')`);
  const contar = async () => (await pool.query(`SELECT COUNT(*)::int AS n, COUNT(imagen_url)::int AS img FROM productos WHERE nombre LIKE 'Producto Lote %'`)).rows[0];
  for (let i = 0; i < 6 && (await contar()).n < 126; i++) await importarLote({ presupuestoMs: 9500, tiendas: [def], paginas: 3 }); // varias invocaciones, como el cron
  const c = await contar(); assert.equal(c.n, 126); assert.equal(c.img, 126, 'todos con imagen');
  assert.equal((await pool.query(`SELECT 1 FROM configuracion WHERE clave = 'IMPORT_CURSOR'`)).rowCount, 1);
  assert.ok((await pool.query(`SELECT imagen_url FROM productos WHERE nombre = 'Producto Lote 7001'`)).rows[0].imagen_url.startsWith('https://cdn.mock'));
});
test('refrescarPrecios: actualiza los productos con captura antigua', { skip }, async () => {
  const { rows } = await pool.query(`SELECT id FROM productos WHERE nombre = 'Producto Lote 7001'`); const id = rows[0].id;
  await pool.query(`UPDATE precios_historial SET capturado_en = NOW() - INTERVAL '2 hours' WHERE producto_id = $1`, [id]);
  precioActual = 90; const r = await refrescarPrecios({ presupuestoMs: 12000 });
  assert.ok(r.actualizados >= 1, JSON.stringify(r));
  assert.equal(Number((await pool.query('SELECT precio FROM precios_historial WHERE producto_id = $1 ORDER BY capturado_en DESC LIMIT 1', [id])).rows[0].precio), 90);
});
