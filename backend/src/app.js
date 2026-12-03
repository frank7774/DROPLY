import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import rutas from './routes/index.js';
import { config } from './config/index.js';
import { errores, noEncontrado } from './middlewares/index.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // detrás de Vercel/Render/nginx: IP real para el límite de peticiones
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: false,
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }
}));
app.use(cors({ origin: config.env === 'production' ? config.webUrl : true }));
app.use(express.json({ limit: '100kb' }));
app.use('/api/v1', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }));
app.get('/salud', (_q, res) => res.json({ ok: true, servicio: 'droply-api' }));
app.use('/api/v1', rutas);
const web = process.env.STATIC_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
if (fs.existsSync(path.join(web, 'index.html'))) { // si el frontend está compilado, la API también lo sirve (un solo puerto)
  app.use(express.static(web, { setHeaders: (res, archivo) => { if (archivo.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache'); } }));
  app.get(/^\/(?!api\/).*/, (_q, res) => res.sendFile(path.join(web, 'index.html')));
}
app.use(noEncontrado);
app.use(errores);
