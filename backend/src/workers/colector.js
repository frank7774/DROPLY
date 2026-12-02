import { todos, uno, query, parametros } from '../models/db.js';
import { ADAPTADORES } from './adaptadores.js';
import { requiereVerificacion } from '../services/detection.js';
import { procesarProducto } from '../services/motor.js';
import { config } from '../config/index.js';

const espera = ms => new Promise(r => setTimeout(r, ms));

/** Registra una captura aplicando la doble verificación (caída > 60 %) antes de guardarla y alertar. */
export async function registrarCaptura(productoId, captura, { verificar } = {}) {
  const p = await parametros();
  const previo = await uno('SELECT precio FROM precios_historial WHERE producto_id = $1 ORDER BY capturado_en DESC LIMIT 1', [productoId]);
  let verificado = false;
  if (previo && requiereVerificacion(Number(previo.precio), captura.precio, { umbral_verificacion: p.umbral_verificacion ?? 0.6 })) {
    const segunda = await verificar?.(captura);
    const confirma = segunda && segunda.disponible && Math.abs(segunda.precio - captura.precio) / captura.precio < 0.02;
    if (!confirma) return { productoId, estado: 'descartada', motivo: 'no superó la doble verificación' };
    verificado = true;
  }
  await query('INSERT INTO precios_historial (producto_id, precio, precio_lista, disponible, verificado) VALUES ($1,$2,$3,$4,$5)', [productoId, captura.precio, captura.precio_lista ?? null, captura.disponible !== false, verificado]);
  const oferta = captura.disponible === false ? null : await procesarProducto(productoId);
  return { productoId, estado: 'registrada', verificado, oferta };
}

export async function cicloColeccion() {
  const tiendas = await todos('SELECT * FROM tiendas WHERE activa');
  const resumen = { tiendas: tiendas.length, capturas: 0, descartadas: 0, ofertas: 0 };
  for (const t of tiendas) {
    const adaptador = ADAPTADORES[t.adaptador]; if (!adaptador) continue;
    const productos = await todos(`SELECT p.*, (SELECT precio FROM precios_historial WHERE producto_id = p.id ORDER BY capturado_en DESC LIMIT 1) AS ultimo_precio FROM productos p WHERE p.tienda_id = $1`, [t.id]);
    const capturas = await adaptador.obtener(t, productos);
    for (const c of capturas) {
      const r = await registrarCaptura(c.producto_id, c, {
        verificar: async () => { await espera(config.worker.esperaVerificacionMs); const p = productos.find(x => x.id === c.producto_id); return (await adaptador.obtener(t, [p]))[0]; },
      });
      if (r.estado === 'registrada') { resumen.capturas++; if (r.oferta) resumen.ofertas++; } else resumen.descartadas++;
    }
  }
  console.log('[colector] ciclo terminado', resumen);
  return resumen;
}
