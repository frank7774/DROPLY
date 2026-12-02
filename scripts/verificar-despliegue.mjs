// Comprueba, ANTES de subir a Vercel, que la función serverless arranca con tu base de datos:
//   DATABASE_URL="postgres://…" JWT_SECRET=algo-largo CRON_SECRET=otro npm run verificar
import http from 'node:http';
process.env.VERCEL ??= '1'; process.env.NODE_ENV ??= 'production';
if (!process.env.DATABASE_URL) { console.error('✗ Define DATABASE_URL (la cadena de conexión de tu PostgreSQL).'); process.exit(1); }
const { default: handler } = await import('../api/index.js');
const srv = http.createServer((req, res) => handler(req, res)); await new Promise(r => srv.listen(0, r));
const llamar = async (u, o) => { const r = await fetch(`http://localhost:${srv.address().port}${u}`, o); return { status: r.status, data: await r.json().catch(() => null) }; };
let fallos = 0; const ok = (c, m, extra = '') => { console.log(`${c ? '✓' : '✗'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fallos++; };
const s = await llamar('/api/v1/salud'); ok(s.status === 200 && s.data?.ok, 'API y base de datos responden', s.data?.error || '');
(s.data?.avisos || []).forEach(a => console.log(`! Aviso: ${a}`));
const c = await llamar('/api/v1/categorias'); ok(c.status === 200 && c.data?.length > 0, 'esquema creado y categorías disponibles', c.status === 200 ? '' : JSON.stringify(c.data));
const p = await llamar('/api/v1/productos?limite=3'); ok(p.status === 200, `catálogo consultable (${p.data?.length ?? 0} productos; vacío es normal antes de importar)`);
const t = await llamar('/api/v1/cron/precios', { headers: { Authorization: 'Bearer incorrecto' } }); ok(t.status === 401 || t.status === 503, 'las tareas programadas están protegidas');
srv.close(); console.log(fallos ? `\n${fallos} comprobación(es) fallaron.` : '\nTodo listo para desplegar ✔'); process.exit(fallos ? 1 : 0);
