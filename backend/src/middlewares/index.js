import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config/index.js';

export class HttpError extends Error { constructor(status, mensaje) { super(mensaje); this.status = status; } }
export const asyncH = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function auth(requerido = true) {
  return (req, _res, next) => {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) return requerido ? next(new HttpError(401, 'Debes iniciar sesión.')) : next();
    try { req.usuario = jwt.verify(token, config.jwtSecret); next(); }
    catch { next(new HttpError(401, 'Sesión inválida o expirada.')); }
  };
}
export const soloAdmin = (req, _res, next) => (req.usuario?.rol === 'admin' ? next() : next(new HttpError(403, 'Solo administradores.')));
export const validar = (esquema, donde = 'body') => (req, _res, next) => {
  const r = esquema.safeParse(req[donde]);
  if (!r.success) return next(new HttpError(400, r.error.issues.map(i => `${i.path.join('.') || 'dato'}: ${i.message}`).join('; ')));
  req[donde] = r.data; next();
};
export const noEncontrado = (_req, res) => res.status(404).json({ error: 'Ruta no encontrada.' });
export function errores(err, _req, res, _next) {
  const status = err.status || (err.code === '23505' ? 409 : 500);
  if (status === 500) console.error(err);
  const mensaje = err.code === '23505' ? 'El registro ya existe.' : status === 500 ? 'Error interno del servidor.' : err.message;
  res.status(status).json({ error: mensaje });
}
export { z };
