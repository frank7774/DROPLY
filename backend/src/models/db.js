import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { config } from '../config/index.js';
const remota = !/localhost|127\.0\.0\.1|@db(:|\/)/.test(config.databaseUrl);
/** Quita sslmode/ssl de la URL (pg los priorizaría sobre la opción ssl y puede fallar con certificados de proveedores como Supabase/Neon). */
export const limpiarUrl = u => { try { const x = new URL(u); ['sslmode', 'ssl'].forEach(k => x.searchParams.delete(k)); return x.toString(); } catch { return u; } };
export const pool = new pg.Pool({
  connectionString: limpiarUrl(config.databaseUrl), ssl: remota ? { rejectUnauthorized: false } : undefined,
  max: config.serverless ? 1 : 10, idleTimeoutMillis: config.serverless ? 5000 : 30000, connectionTimeoutMillis: 10000,
});
pool.on('error', e => console.error('[pg] conexión inactiva con error:', e.message));
export const query = (text, params) => pool.query(text, params);
export const uno = async (text, params) => (await pool.query(text, params)).rows[0] || null;
export const todos = async (text, params) => (await pool.query(text, params)).rows;
export async function parametros() {
  const filas = await todos('SELECT clave, valor FROM parametros_deteccion');
  return Object.fromEntries(filas.map(f => [f.clave, Number(f.valor)]));
}

/** Aplica database/schema.sql (idempotente) para que el despliegue no requiera pasos manuales. */
export async function aplicarEsquema(cli = pool) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const f = [path.resolve(aqui, '../../../database/schema.sql'), path.resolve(process.cwd(), 'database/schema.sql'), path.resolve(process.cwd(), '../database/schema.sql')].find(x => fs.existsSync(x));
  if (!f) throw new Error('No se encontró database/schema.sql');
  await cli.query(fs.readFileSync(f, 'utf8'));
}

/** ¿Ya existe el esquema completo? (evita reaplicarlo en cada arranque en frío) */
export async function esquemaAlDia(cli = pool) {
  const r = await cli.query(`SELECT to_regclass('public.mensajes_asistente') AS t, (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = 'usuarios' AND column_name = 'google_id')::int AS c`);
  return !!r.rows[0].t && r.rows[0].c > 0;
}
/** Aplica el esquema solo si falta, con bloqueo para que varios arranques simultáneos no choquen. */
export async function asegurarEsquema() {
  if (await esquemaAlDia()) return;
  const c = await pool.connect();
  try { await c.query('SELECT pg_advisory_lock(727272)'); if (!(await esquemaAlDia(c))) await aplicarEsquema(c); } finally { await c.query('SELECT pg_advisory_unlock(727272)').catch(() => {}); c.release(); }
}
