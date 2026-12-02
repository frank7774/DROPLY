import { z } from '../middlewares/index.js';
import { responder } from '../services/asistente.js';

export const esquema = z.object({ mensaje: z.string().trim().min(1).max(500), historial: z.array(z.object({ rol: z.enum(['usuario', 'asistente']), texto: z.string().max(600) })).max(8).optional() });
export async function preguntar(req, res) {
  res.json(await responder({ usuarioId: req.usuario?.id ?? null, texto: req.body.mensaje, historial: req.body.historial ?? [], canal: 'web' }));
}
