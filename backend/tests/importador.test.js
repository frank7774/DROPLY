// Pipeline real extremo a extremo contra un servidor local que imita la API de VTEX (requiere PostgreSQL).
process.env.WORKER_PAUSA_MS = '0';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../src/app.js';
import { pool } from '../src/models/db.js';
import { importarDescuentos, probarTienda } from '../src/workers/importador.js';

const skip = !process.env.DATABASE_URL && 'define DATABASE_URL';
const item = (id, nombre, marca, precio, lista, stock = 5) => ({ productId: id, productName: nombre, brand: marca, link: `/p/${id}`, categories: ['/Tecnologia/'],
  items: [{ itemId: id, images: [{ imageUrl: `http://cdn.mock/${id}.jpg` }], sellers: [{ commertialOffer: { Price: precio, ListPrice: lista, AvailableQuantity: stock } }] }] });
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/robots.txt')) { res.writeHead(404); return res.end(); }
  if (req.url.startsWith('/img.png')) { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end(Buffer.from('89504e470d0a1a0a', 'hex')); }
  res.writeHead(206, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify([item('9001', 'Smart TV Mock 55" 4K', 'MockTV', 1299, 2599), item('9002', 'Laptop Mock Pro', 'MockPC', 2400, 2500), item('9003', 'Audifonos Mock', 'MockAudio', 99, 399, 0)]));
});
after(async () => { server.close(); await pool.end(); });

test('importa solo productos disponibles con descuento ≥ 20 %, con imagen, y los expone en la API', { skip }, async () => {
  await new Promise(r => server.listen(0, r));
  const tienda = { nombre: 'TiendaMock', url_base: `http://localhost:${server.address().port}` };
  assert.equal((await probarTienda({ ...tienda, nombre: 'x' }, undefined)).ok, true);
  const r = await importarDescuentos(tienda, { terminos: ['televisor'], minDescuento: 20 });
  assert.equal(r.importados, 1); // 9002 con 4 % y 9003 sin stock quedan fuera
  const api = app.listen(0); const base = `http://localhost:${api.address().port}/api/v1`;
  const lista = await (await fetch(`${base}/productos?con_descuento=true&orden=descuento&limite=60`)).json();
  const tv = lista.find(p => p.nombre.includes('Smart TV Mock'));
  const dest = await (await fetch(`${base}/productos?destacado=true&orden=descuento&limite=60`)).json();
  assert.ok(dest.some(p => p.id === tv.id), 'el producto con imagen y descuento razonable es destacado'); assert.ok(dest.every(p => p.imagen_directa));
  await pool.query(`UPDATE productos SET imagen_url = $1 WHERE id = $2`, [`http://localhost:${server.address().port}/img.png`, tv.id]);
  const img = await fetch(`${base}/productos/${tv.id}/imagen`); assert.equal(img.status, 200); assert.equal(img.headers.get('content-type'), 'image/png');
  api.close();
  assert.ok(tv); assert.equal(tv.imagen_directa, 'https://cdn.mock/9001.jpg'); assert.equal(tv.imagen_url, `/api/v1/productos/${tv.id}/imagen`); assert.equal(tv.descuento_anunciado_pct, 50); assert.equal(tv.categoria_slug, 'tecnologia');
});
