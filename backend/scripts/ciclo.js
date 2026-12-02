// Ejecuta UN ciclo de recolección y termina (para GitHub Actions o cron externo).
import { cicloColeccion } from '../src/workers/colector.js';
import { pool } from '../src/models/db.js';
const r = await cicloColeccion(); console.log(JSON.stringify(r)); await pool.end();
