// Carga catálogo de demostración, 90 días de historial y usuarios de prueba. Uso: npm run db:seed
import bcrypt from 'bcryptjs';
import path from 'node:path';
import { pool } from '../src/models/db.js';
import { generarCatalogo } from '../src/demo/catalogo.js';
import { procesarProducto } from '../src/services/motor.js';

export async function sembrar() {
const cat = generarCatalogo(new Date());
const c = await pool.connect();
try {
  await c.query('BEGIN');
  await c.query('TRUNCATE notificaciones, reportes_oferta, ofertas_detectadas, listas_seguimiento, precios_historial, productos, categorias, tiendas, usuarios RESTART IDENTITY CASCADE');
  for (const t of cat.tiendas) await c.query(`INSERT INTO tiendas (id, nombre, url_base, adaptador) VALUES ($1,$2,$3,'demo')`, [t.id, t.nombre, t.url_base]);
  for (const k of cat.categorias) await c.query('INSERT INTO categorias (id, nombre, slug) VALUES ($1,$2,$3)', [k.id, k.nombre, k.slug]);
  const idCat = Object.fromEntries(cat.categorias.map(k => [k.slug, k.id]));
  for (const p of cat.productos) {
    await c.query('INSERT INTO productos (id, tienda_id, categoria_id, nombre, marca, clave_comparacion, url, sku_tienda) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [p.id, p.tienda_id, idCat[p.categoria_slug], p.nombre, p.marca, p.clave_comparacion, p.url, p.sku_tienda]);
    for (const h of p.historial) await c.query('INSERT INTO precios_historial (producto_id, precio, disponible, capturado_en) VALUES ($1,$2,$3,$4)', [p.id, h.precio, h.disponible, h.capturado_en]);
  }
  await c.query(`SELECT setval('productos_id_seq', (SELECT MAX(id) FROM productos)), setval('tiendas_id_seq', 3), setval('categorias_id_seq', 9)`);
  const hash = await bcrypt.hash('Droply2026!', 10);
  await c.query(`INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, plan, correo_verificado, consentimiento_en) VALUES
    ('Administrador', 'admin@droply.pe', $1, 'admin', 'premium', TRUE, NOW()),
    ('Camila Demo', 'camila@droply.pe', $1, 'usuario', 'gratuito', TRUE, NOW())`, [hash]);
  await c.query('COMMIT');
} catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
let ofertas = 0;
for (const p of cat.productos) if (await procesarProducto(p.id)) ofertas++;
console.log(`Seed listo: ${cat.productos.length} productos, ${ofertas} ofertas detectadas.`);
console.log('Usuarios: admin@droply.pe / camila@droply.pe  ·  contraseña: Droply2026!');
}
if (process.argv[1] && path.basename(process.argv[1]) === 'seed.js') { await sembrar(); await pool.end(); }
