import { HttpError } from '../middlewares/index.js';
import { config } from '../config/index.js';
import { importarLote, refrescarPrecios } from '../workers/lotes.js';

/** Vercel Cron envía `Authorization: Bearer $CRON_SECRET`; GitHub Actions/cron externo usan el mismo encabezado. */
export function protegerCron(req, _res, next) {
  if (!config.cronSecret) return next(new HttpError(503, 'CRON_SECRET no está configurado en el servidor.'));
  if (req.headers.authorization !== `Bearer ${config.cronSecret}`) return next(new HttpError(401, 'No autorizado.'));
  next();
}
const ms = req => Math.min(Math.max(Number(req.query.ms) || 40000, 10000), 55000);
export const cronImportar = async (req, res) => res.json(await importarLote({ presupuestoMs: ms(req) }));
export const cronPrecios = async (req, res) => res.json(await refrescarPrecios({ presupuestoMs: ms(req) }));
