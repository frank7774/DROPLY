// Prueba el conector VTEX contra un servidor local que imita la API pública documentada (no llama a tiendas reales).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsearProductoVtex } from '../src/workers/vtex.js';
import { clasificar, claveComparacion } from '../src/workers/importador.js';

const muestra = { productId: '1', productName: 'Zapatillas Nike Revolution 7 Hombre', brand: 'Nike', link: 'https://www.ejemplo.pe/zapatillas-nike/p', categories: ['/Deportes/Zapatillas/'],
  items: [{ itemId: '555', images: [{ imageUrl: 'http://ejemplo.vteximg.com.br/arquivos/ids/1/nike.jpg' }], sellers: [{ commertialOffer: { Price: 149.9, ListPrice: 299.9, AvailableQuantity: 12 } }] }] };
test('parsea precio, lista, stock e imagen (https)', () => {
  const p = parsearProductoVtex(muestra, 'https://www.ejemplo.pe');
  assert.equal(p.sku, '555'); assert.equal(p.precio, 149.9); assert.equal(p.precio_lista, 299.9); assert.equal(p.disponible, true);
  assert.equal(p.imagen, 'https://ejemplo.vteximg.com.br/arquivos/ids/1/nike.jpg');
});
test('sin oferta vigente → null; sin lista mayor → precio_lista null', () => {
  assert.equal(parsearProductoVtex({ ...muestra, items: [{ itemId: '1', sellers: [{ commertialOffer: { Price: 0 } }] }] }, 'https://x.pe'), null);
  const s = structuredClone(muestra); s.items[0].sellers[0].commertialOffer.ListPrice = 149.9;
  assert.equal(parsearProductoVtex(s, 'https://x.pe').precio_lista, null);
});
test('clasifica categorías y genera clave de comparación', () => {
  const p = parsearProductoVtex(muestra, 'https://www.ejemplo.pe');
  assert.equal(clasificar(p), 'deportes');
  assert.equal(clasificar({ nombre: 'Smart TV 55 pulgadas', categorias: [] }), 'tecnologia');
  assert.equal(claveComparacion(p), 'nike-zapatillas-revolution-hombre');
});

import { extraerDeJson, extraerDeHtml } from '../src/workers/html.js';
test('adaptador html: extrae productos de JSON incrustado (estructuras tipo Falabella y Ripley, supuestas)', () => {
  const next = { props: { pageProps: { results: [
    { productId: 'F1', displayName: 'Zapatillas Running Hombre Interact Run', brand: 'NIKE', url: '/falabella-pe/product/F1/zapatillas', mediaUrls: ['https://media.falabella.com/falabellaPE/F1_01/public'],
      prices: [{ price: ['229'], type: 'internetPrice', crossed: false }, { price: ['379'], type: 'normalPrice', crossed: true }] },
    { id: 'R1', name: 'ZAPATILLAS HOMBRE NIKE RUNNING AIR WINFLO', url: '/zapatillas-nike-p/R1', images: ['//home.ripley.com.pe/R1.jpg'], prices: { listPrice: 489.99, offerPrice: 342.99, cardPrice: 308.69 } } ] } } };
  const r = extraerDeJson(next, 'https://tienda.pe');
  assert.equal(r.length, 2);
  assert.deepEqual([r[0].precio, r[0].precio_lista, r[0].marca], [229, 379, 'NIKE']);
  assert.deepEqual([r[1].precio, r[1].precio_lista, r[1].imagen], [342.99, 489.99, 'https://home.ripley.com.pe/R1.jpg']);
});
test('adaptador html: respaldo por DOM con imagen y precios S/', () => {
  const r = extraerDeHtml('<a href="/p/1"><img src="/i.jpg" alt="Zapatillas Nike Pegasus 40"><span>S/ 499</span><span>S/ 289</span></a>', 'https://t.pe');
  assert.deepEqual([r[0].precio, r[0].precio_lista, r[0].imagen], [289, 499, 'https://t.pe/i.jpg']);
});
