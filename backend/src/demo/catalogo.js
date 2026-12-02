// Catálogo de demostración determinista (lo usan el seed de la BD y el modo demo del frontend).
export const TIENDAS = [
  { id: 1, nombre: 'Oechsle', url_base: 'https://www.oechsle.pe' },
  { id: 2, nombre: 'Ripley', url_base: 'https://simple.ripley.com.pe' },
  { id: 3, nombre: 'Falabella', url_base: 'https://www.falabella.com.pe' },
];
export const CATEGORIAS = [
  { id: 1, nombre: 'Tecnología', slug: 'tecnologia' }, { id: 2, nombre: 'Moda', slug: 'moda' },
  { id: 3, nombre: 'Hogar', slug: 'hogar' }, { id: 4, nombre: 'Supermercado', slug: 'supermercado' },
  { id: 5, nombre: 'Belleza', slug: 'belleza' }, { id: 6, nombre: 'Deportes', slug: 'deportes' },
  { id: 7, nombre: 'Herramientas', slug: 'herramientas' }, { id: 8, nombre: 'Juguetes', slug: 'juguetes' },
  { id: 9, nombre: 'Otras', slug: 'otras' },
];
const BASE = [
  ['tecnologia', 'Smart TV Samsung 55" 4K UHD', 'Samsung', 2399, 'normal'],
  ['tecnologia', 'Laptop Lenovo IdeaPad 15" Ryzen 5', 'Lenovo', 2199, 'liquidacion'],
  ['tecnologia', 'Audífonos inalámbricos Sony WH-CH520', 'Sony', 219, 'error'],
  ['tecnologia', 'Celular Xiaomi Redmi Note 13 256 GB', 'Xiaomi', 799, 'aparente'],
  ['hogar', 'Refrigeradora LG No Frost 300 L', 'LG', 1899, 'liquidacion'],
  ['hogar', 'Lavadora Samsung 18 kg Inverter', 'Samsung', 1799, 'normal'],
  ['hogar', 'Licuadora Oster 600 W 1.5 L', 'Oster', 189, 'aparente'],
  ['hogar', 'Freidora de aire Philips 4.1 L', 'Philips', 459, 'normal'],
  ['deportes', 'Zapatillas Nike Revolution 7 Hombre', 'Nike', 299, 'liquidacion'],
  ['deportes', 'Zapatillas Adidas Duramo SL Mujer', 'Adidas', 279, 'normal'],
  ['deportes', 'Zapatillas Puma Softride Running', 'Puma', 249, 'error'],
  ['deportes', 'Bicicleta montañera aro 26 Altitude', 'Altitude', 899, 'normal'],
  ['moda', 'Casaca impermeable Columbia Hombre', 'Columbia', 329, 'liquidacion'],
  ['moda', 'Jean slim fit Levi\'s 511', 'Levi\'s', 249, 'aparente'],
  ['moda', 'Polo piqué Lacoste classic', 'Lacoste', 219, 'normal'],
  ['moda', 'Reloj Casio Collection analógico', 'Casio', 169, 'liquidacion'],
];
function prng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const DIA = 86_400_000;

/** Genera productos con 90 días de historial (1 captura diaria). El escenario se aplica solo a la tienda 'foco'. */
export function generarCatalogo(ahora = new Date(), dias = 90) {
  const productos = []; let id = 1;
  BASE.forEach(([cat, nombre, marca, precio, esc], bi) => {
    const foco = (bi % 3) + 1;
    TIENDAS.forEach(t => {
      const r = prng(bi * 97 + t.id * 13);
      const factor = 1 + (t.id - 2) * 0.03 + (r() - 0.5) * 0.03;
      const base = Math.round(precio * factor);
      const historial = [];
      for (let d = dias; d >= 0; d--) {
        let p = base * (1 + (r() - 0.5) * 0.04);
        if (t.id === foco && esc !== 'normal') {
          if (esc === 'liquidacion' && d <= 2) p = base * 0.7;
          if (esc === 'error' && d === 0) p = base * 0.27;
          if (esc === 'aparente') { if (d <= 24 && d >= 1) p = base * 1.6; if (d === 0) p = base * 1.6 * 0.72; }
        }
        historial.push({ precio: Math.round(p * 100) / 100, disponible: true, capturado_en: new Date(ahora.getTime() - d * DIA - (d === 0 ? 0 : 3600_000)).toISOString() });
      }
      productos.push({
        id: id++, tienda_id: t.id, categoria_slug: cat, nombre, marca, clave_comparacion: `${marca}-${bi}`.toLowerCase(),
        url: `${t.url_base}/producto/${bi}-${t.nombre.toLowerCase()}`, sku_tienda: `${t.id}${String(bi).padStart(4, '0')}`, historial,
      });
    });
  });
  return { tiendas: TIENDAS, categorias: CATEGORIAS, productos };
}
