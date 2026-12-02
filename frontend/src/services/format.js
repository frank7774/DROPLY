const pen = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
export const sol = n => (n == null ? '—' : pen.format(n).replace('PEN', 'S/').replace(/\s/g, ' '));
export function hace(fecha) {
  const m = Math.round((Date.now() - new Date(fecha).getTime()) / 60000);
  if (m < 1) return 'ahora'; if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60); if (h < 48) return `hace ${h} h`; return `hace ${Math.round(h / 24)} d`;
}
export const porConfirmar = fecha => Date.now() - new Date(fecha).getTime() > 24 * 3600_000; // RN08
export const fechaCorta = f => new Date(f).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
export const EMOJI = { tecnologia: '💻', moda: '👕', hogar: '🏠', supermercado: '🛒', belleza: '💄', deportes: '👟', herramientas: '🛠️', juguetes: '🧸', otras: '✨' };
