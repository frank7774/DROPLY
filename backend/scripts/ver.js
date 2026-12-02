// Arranque todo-en-uno SIN Docker ni PostgreSQL instalado:  npm run ver
// Levanta un PostgreSQL embebido, crea el esquema, importa productos REALES (si hay internet) o carga el catálogo demo,
// y sirve la web + la API en un solo puerto.
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';

const dir = path.resolve(process.env.PGDATA_DIR || '.pgdata'), puertoPg = Number(process.env.PG_PORT || 54329), puerto = Number(process.env.PORT || 4000);
const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'droply', password: 'droply', port: puertoPg, persistent: true, onLog: () => {}, onError: () => {} });
const nuevo = !fs.existsSync(path.join(dir, 'PG_VERSION'));
console.log('▸ Iniciando base de datos embebida…');
if (nuevo) await pg.initialise();
await pg.start();
if (nuevo) await pg.createDatabase('droply');
process.env.DATABASE_URL = `postgres://droply:droply@localhost:${puertoPg}/droply`;
process.env.PORT = String(puerto);
process.env.WEB_URL ??= `http://localhost:${puerto}`;

const { pool } = await import('../src/models/db.js');
await pool.query(fs.readFileSync(new URL('../../database/schema.sql', import.meta.url), 'utf8'));
const cuenta = async () => (await pool.query('SELECT COUNT(*)::int AS n FROM productos')).rows[0].n;
let real = false;
if (!process.env.SOLO_DEMO && (await cuenta()) === 0) {
  console.log('▸ Importando productos REALES con descuento (puede tardar 1–2 minutos)…');
  const { importarTodo } = await import('../src/workers/importador.js'); 
  await importarTodo({ modo: 'rapido', log: m => console.log('  ' + m) });
  real = (await cuenta()) > 0;
}
if ((await cuenta()) === 0) { console.log('▸ Sin conexión a las tiendas: cargando catálogo de demostración (ilustraciones en lugar de fotos).'); const { sembrar } = await import('./seed.js'); await sembrar(); }
const { default: bcrypt } = await import('bcryptjs'); const h = await bcrypt.hash('Droply2026!', 10);
for (const [n, c, rol, plan] of [['Administrador', 'admin@droply.pe', 'admin', 'premium'], ['Camila Demo', 'camila@droply.pe', 'usuario', 'gratuito']])
  await pool.query(`INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, plan, correo_verificado, consentimiento_en) VALUES ($1,$2,$3,$4,$5,TRUE,NOW()) ON CONFLICT (correo) DO NOTHING`, [n, c, h, rol, plan]);

const { cargarAjustes } = await import('../src/services/ajustes.js'); await cargarAjustes();
const { app } = await import('../src/app.js');
const server = app.listen(puerto, () => {
  const url = `http://localhost:${puerto}`;
  console.log(`\n✔ Droply listo en ${url}\n  Usuarios: camila@droply.pe (usuario) · admin@droply.pe (admin) · contraseña Droply2026!\n  Datos: ${real ? 'REALES de las tiendas' : 'de demostración'}  ·  Ctrl+C para salir`);
  if (!process.env.NO_ABRIR) exec(process.platform === 'win32' ? `start "" ${url}` : process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`, () => {});
});
if (!process.env.SOLO_DEMO) { const { programarTareas, importarCompleto } = await import('../src/workers/programador.js'); programarTareas({ importarAlInicio: false }); if (real) { console.log('▸ Importando el catálogo COMPLETO en segundo plano (los productos irán apareciendo en la web)…'); importarCompleto(m => console.log('  ' + m)); } }
const salir = async () => { server.close(); await pool.end(); await pg.stop(); process.exit(0); };
process.on('SIGINT', salir); process.on('SIGTERM', salir);
