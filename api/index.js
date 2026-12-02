// Punto de entrada serverless para Vercel: todas las rutas /api/* llegan aquí (ver vercel.json).
import { app } from '../backend/src/app.js';
import { preparar } from '../backend/src/arranque.js';

export default async function handler(req, res) {
  try { await preparar(); }
  catch (e) {
    console.error('[arranque] no se pudo preparar la base de datos:', e.message);
    res.statusCode = 503; res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'Servicio no disponible: revisa la variable DATABASE_URL del despliegue.' }));
  }
  return app(req, res);
}
