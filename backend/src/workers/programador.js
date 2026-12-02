// Tareas periódicas dentro del propio servidor (despliegue de un solo proceso): precios cada N min e importación completa diaria.
import { config } from '../config/index.js';
import { uno } from '../models/db.js';
import { cicloColeccion } from './colector.js';
import { importarTodo } from './importador.js';

let importando = false;
export async function importarCompleto(log = console.log) {
  if (importando) return; importando = true;
  try { const r = await importarTodo({ modo: 'completo', log }); log(`[importación] ${r.importados} productos con descuento actualizados`); } catch (e) { log(`[importación] error: ${e.message}`); } finally { importando = false; }
}
export function programarTareas({ importarAlInicio = true, log = console.log } = {}) {
  setInterval(() => cicloColeccion().catch(e => log(`[colector] ${e.message}`)), config.worker.cada * 60_000);
  setInterval(() => importarCompleto(log), 24 * 3600_000);
  if (importarAlInicio) setTimeout(async () => { const { n } = await uno('SELECT COUNT(*)::int AS n FROM productos'); if (n < 50) importarCompleto(log); }, 8000);
}
