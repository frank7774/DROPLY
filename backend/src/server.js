import { app } from './app.js';
import { config } from './config/index.js';
import { iniciar } from './arranque.js';
import { programarTareas } from './workers/programador.js';

await iniciar();   // esquema (solo si falta) + integraciones guardadas desde Admin → Integraciones
app.listen(config.port, () => console.log(`Droply API en http://localhost:${config.port}/api/v1`));
if (process.env.WORKER_EMBEBIDO === 'true') { console.log('Tareas periódicas activas (precios + importación diaria).'); programarTareas(); }
