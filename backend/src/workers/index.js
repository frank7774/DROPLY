// Proceso independiente: ejecuta la recolección periódicamente (BullMQ + Redis si REDIS_URL existe; si no, temporizador).
import { config } from '../config/index.js';
import { cicloColeccion } from './colector.js';

const cadaMs = config.worker.cada * 60_000;
if (config.redisUrl) {
  const { Queue, Worker } = await import('bullmq');
  const { default: IORedis } = await import('ioredis');
  const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null });
  const cola = new Queue('droply-colector', { connection });
  await cola.upsertJobScheduler('ciclo-recoleccion', { every: cadaMs }, { name: 'ciclo' });
  new Worker('droply-colector', async () => cicloColeccion(), { connection, concurrency: 1 });
  console.log(`[worker] BullMQ activo: ciclo cada ${config.worker.cada} min`);
} else {
  console.log(`[worker] sin Redis: temporizador local cada ${config.worker.cada} min`);
  const correr = () => cicloColeccion().catch(e => console.error('[worker] error', e));
  correr(); setInterval(correr, cadaMs);
}
