// Motor de detección de ofertas (reglas RN01–RN03 del informe). Módulo puro, sin dependencias.
export const PARAMETROS = {
  umbral_liquidacion: 0.15, // RN01
  umbral_error: 0.5,        // RN02
  umbral_error_otras: 0.4,  // RN02
  umbral_inflado: 0.15,     // RN03
  umbral_verificacion: 0.6, // caída que exige segunda captura
};
const DIA = 86_400_000;

export function mediana(valores) {
  const v = valores.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/**
 * Clasifica una variación de precio.
 * @returns 'posible_error_precio' | 'liquidacion_real' | 'descuento_aparente' | 'sin_oferta'
 */
export function clasificarOferta({ precioActual, mediana30d, medianaOtras = null, baseline = null, pico14d = null }, p = PARAMETROS) {
  if (!mediana30d || !precioActual) return 'sin_oferta';
  const caida = 1 - precioActual / mediana30d;
  const bajoOtras = medianaOtras ? 1 - precioActual / medianaOtras : 0;
  if (caida >= p.umbral_error && bajoOtras >= p.umbral_error_otras) return 'posible_error_precio';
  if (caida >= p.umbral_liquidacion) {
    // RN03: el precio previo fue elevado artificialmente en los 14 días anteriores
    const inflado = baseline && pico14d && pico14d >= baseline * (1 + p.umbral_inflado);
    const caidaBase = baseline ? 1 - precioActual / baseline : caida;
    if (inflado && caidaBase < p.umbral_liquidacion) return 'descuento_aparente';
    return 'liquidacion_real';
  }
  return 'sin_oferta';
}

/** Puntaje de oferta 1–100: descuento real vs. mediana, cercanía al mínimo, confianza y penalización por lista inflada. */
export function puntajeOferta({ precio, mediana, minimo, lista = null, dias }) {
  if (!mediana) return 1;
  const A = Math.min(Math.max(0, (mediana - precio) / mediana) / 0.5, 1);
  const B = mediana > minimo ? Math.min(1, Math.max(0, 1 - (precio - minimo) / (mediana - minimo))) : precio <= minimo ? 1 : 0;
  const c = Math.min(dias / 30, 1);
  const g = lista ? Math.max(0, (lista - mediana) / mediana) : 0;
  const pen = Math.min(g / 0.5, 1) * 25;
  return Math.min(100, Math.max(1, Math.round(100 * (0.6 * A + 0.4 * B) * c - pen)));
}

/** Analiza un producto a partir de su historial [{precio, capturado_en}] (la última captura es el precio actual). */
export function analizarProducto(historial, { medianaOtras = null, ahora = new Date(), lista = null } = {}, p = PARAMETROS) {
  const h = [...historial].map(x => ({ precio: Number(x.precio), t: new Date(x.capturado_en).getTime() })).sort((a, b) => a.t - b.t);
  if (h.length < 3) return { tipo: 'sin_oferta', motivo: 'historial insuficiente' };
  const actual = h[h.length - 1];
  const previos = h.slice(0, -1);
  const t = ahora.getTime();
  const enRango = (desde, hasta) => previos.filter(x => t - x.t >= desde * DIA && t - x.t < hasta * DIA).map(x => x.precio);
  const mediana30d = mediana(enRango(0, 30));
  const baseline = mediana(enRango(30, 90));
  const ult14 = enRango(0, 14);
  const pico14d = ult14.length ? Math.max(...ult14) : null;
  const tipo = clasificarOferta({ precioActual: actual.precio, mediana30d, medianaOtras, baseline, pico14d }, p);
  const todos90 = previos.filter(x => t - x.t < 90 * DIA).map(x => x.precio);
  const minimo = todos90.length ? Math.min(...todos90, actual.precio) : actual.precio;
  const dias = new Set(previos.map(x => Math.floor(x.t / DIA))).size;
  return {
    tipo, precioActual: actual.precio, mediana30d, baseline, pico14d, medianaOtras,
    descuentoPct: mediana30d ? Math.round((1 - actual.precio / mediana30d) * 10000) / 100 : 0,
    puntaje: puntajeOferta({ precio: actual.precio, mediana: mediana30d, minimo, lista, dias }),
  };
}

/** ¿La caída respecto al precio anterior exige doble verificación? */
export const requiereVerificacion = (precioPrevio, precioNuevo, p = PARAMETROS) =>
  precioPrevio > 0 && 1 - precioNuevo / precioPrevio > p.umbral_verificacion;
