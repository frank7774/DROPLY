import { z, HttpError } from '../middlewares/index.js';
import { uno, todos, query } from '../models/db.js';
import { registrarCaptura, cicloColeccion } from '../workers/colector.js';
import { importarTodo } from '../workers/importador.js';
import { importarLote, refrescarPrecios } from '../workers/lotes.js';
import { config } from '../config/index.js';
import { leerAjustes, guardarAjustes } from '../services/ajustes.js';

export const esquemas = {
  tienda: z.object({ nombre: z.string().trim().min(2).max(100), url_base: z.string().url(), adaptador: z.enum(['vtex', 'html', 'demo']).default('vtex'), activa: z.boolean().optional(), frecuencia_minutos: z.number().int().min(5).max(1440).optional() }),
  tiendaEditar: z.object({ activa: z.boolean().optional(), frecuencia_minutos: z.number().int().min(5).max(1440).optional(), adaptador: z.enum(['vtex', 'html', 'demo']).optional() }),
  categoria: z.object({ nombre: z.string().trim().min(2).max(100), slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]+$/).max(100) }),
  usuario: z.object({ plan: z.enum(['gratuito', 'premium']).optional(), rol: z.enum(['usuario', 'admin']).optional() }),
  parametros: z.record(z.string(), z.number()),
  ajustes: z.record(z.string(), z.string().max(500)),
  simular: z.object({ producto_id: z.number().int().positive(), precio: z.number().positive() }),
};
export const tiendas = async (_q, res) => res.json(await todos('SELECT * FROM tiendas ORDER BY id'));
export async function crearTienda(req, res) {
  const t = req.body;
  res.status(201).json(await uno('INSERT INTO tiendas (nombre, url_base, adaptador, activa, frecuencia_minutos) VALUES ($1,$2,$3,$4,$5) RETURNING *', [t.nombre, t.url_base, t.adaptador, t.activa ?? true, t.frecuencia_minutos ?? 60]));
}
export async function editarTienda(req, res) {
  const t = await uno('UPDATE tiendas SET activa = COALESCE($1, activa), frecuencia_minutos = COALESCE($2, frecuencia_minutos), adaptador = COALESCE($3, adaptador) WHERE id = $4 RETURNING *', [req.body.activa ?? null, req.body.frecuencia_minutos ?? null, req.body.adaptador ?? null, req.params.id]);
  if (!t) throw new HttpError(404, 'Tienda no encontrada.'); res.json(t);
}
export async function crearCategoria(req, res) { res.status(201).json(await uno('INSERT INTO categorias (nombre, slug) VALUES ($1,$2) RETURNING *', [req.body.nombre, req.body.slug])); }
export const usuarios = async (_q, res) => res.json(await todos('SELECT id, nombre, correo, plan, rol, correo_verificado, (telegram_id IS NOT NULL) AS telegram_vinculado, creado_en FROM usuarios ORDER BY id DESC LIMIT 200'));
export async function editarUsuario(req, res) {
  const u = await uno('UPDATE usuarios SET plan = COALESCE($1, plan), rol = COALESCE($2, rol) WHERE id = $3 RETURNING id, nombre, correo, plan, rol', [req.body.plan ?? null, req.body.rol ?? null, req.params.id]);
  if (!u) throw new HttpError(404, 'Usuario no encontrado.'); res.json(u);
}
export const parametrosGet = async (_q, res) => res.json(await todos('SELECT clave, valor::float, descripcion FROM parametros_deteccion ORDER BY clave'));
export async function parametrosPut(req, res) {
  for (const [clave, valor] of Object.entries(req.body)) {
    const r = await query('UPDATE parametros_deteccion SET valor = $1 WHERE clave = $2', [valor, clave]);
    if (!r.rowCount) throw new HttpError(400, `Parámetro desconocido: ${clave}`);
  }
  res.json({ ok: true });
}
export async function simular(req, res) { res.json(await registrarCaptura(req.body.producto_id, { precio: req.body.precio, disponible: true }, { verificar: async c => c })); }
export async function ejecutarCiclo(_q, res) { res.json(config.serverless ? await refrescarPrecios({ presupuestoMs: 45000 }) : await cicloColeccion()); }

// Importación de productos reales en segundo plano, con registro del avance.
const job = { corriendo: false, log: [], inicio: null, fin: null, resultado: null };
export async function iniciarImportacion(req, res) {
  if (job.corriendo) return res.status(202).json({ ...job });
  if (config.serverless) { // En Vercel no hay segundo plano: se importa un lote (~45 s) y se puede repetir; el cron sigue con el resto
    Object.assign(job, { corriendo: true, log: [], inicio: new Date().toISOString(), fin: null, resultado: null });
    try { const r = await importarLote({ presupuestoMs: 50000, log: m => job.log.push(m) }); job.resultado = { importados: r.importados }; job.log.push(`Lote terminado: ${r.importados} productos en ${r.consultas} consultas (${Math.round(r.ms / 1000)} s). Pulsa de nuevo para continuar; el cron sigue automáticamente.`); }
    catch (e) { job.log.push(`Error: ${e.message}`); } finally { job.corriendo = false; job.fin = new Date().toISOString(); }
    return res.json({ ...job });
  }
  Object.assign(job, { corriendo: true, log: [], inicio: new Date().toISOString(), fin: null, resultado: null });
  importarTodo({ modo: req.body?.modo === 'rapido' ? 'rapido' : 'completo', log: m => job.log.push(m) })
    .then(r => { job.resultado = r; job.log.push(`Listo: ${r.importados} productos importados.`); })
    .catch(e => job.log.push(`Error: ${e.message}`)).finally(() => { job.corriendo = false; job.fin = new Date().toISOString(); });
  res.status(202).json({ ...job });
}
export const estadoImportacion = (_q, res) => res.json({ ...job });

export const ajustesGet = async (_q, res) => res.json(await leerAjustes());
export async function ajustesPut(req, res) { await guardarAjustes(req.body); res.json(await leerAjustes()); }
