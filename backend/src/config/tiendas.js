// Tiendas candidatas. 'vtex' = API pública de catálogo de VTEX (Oechsle está documentada como VTEX).
// Ejecuta `npm run descubrir -- --probe` para comprobar cuáles responden desde tu red antes de importar.
export const TIENDAS_REALES = [
  { nombre: 'Oechsle', url_base: 'https://www.oechsle.pe', adaptador: 'vtex' },
  { nombre: 'Promart', url_base: 'https://www.promart.pe', adaptador: 'vtex' },
  { nombre: 'Plaza Vea', url_base: 'https://www.plazavea.com.pe', adaptador: 'vtex' },
  { nombre: 'Wong', url_base: 'https://www.wong.pe', adaptador: 'vtex' },
  { nombre: 'Metro', url_base: 'https://www.metro.pe', adaptador: 'vtex' },
  // Ripley y Falabella: adaptador 'html' EXPERIMENTAL (lee el JSON/HTML de las páginas de listado).
  { nombre: 'Ripley', url_base: 'https://simple.ripley.com.pe', adaptador: 'html' },
  { nombre: 'Falabella', url_base: 'https://www.falabella.com.pe', adaptador: 'html' },
];
export const TERMINOS = ['smart tv', 'smartphone', 'tablet', 'consola', 'monitor', 'cocina', 'microondas', 'colchon', 'sofa', 'polo', 'jean', 'vestido', 'zapatos', 'mochila', 'reloj', 'juguete', 'taladro', 'maquillaje', 'bicicleta deportiva', 'zapatillas', 'televisor', 'laptop', 'celular', 'refrigeradora', 'lavadora', 'audifonos', 'casaca', 'licuadora', 'freidora', 'bicicleta', 'perfume'];
