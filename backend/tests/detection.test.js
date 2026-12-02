import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificarOferta, mediana, analizarProducto, puntajeOferta, requiereVerificacion } from '../src/services/detection.js';

test('mediana', () => { assert.equal(mediana([3, 1, 2]), 2); assert.equal(mediana([1, 2, 3, 4]), 2.5); assert.equal(mediana([]), null); });
test('CP05 · caída 20 % → liquidación real (RN01)', () => assert.equal(clasificarOferta({ precioActual: 80, mediana30d: 100 }), 'liquidacion_real'));
test('caída 10 % → sin oferta', () => assert.equal(clasificarOferta({ precioActual: 90, mediana30d: 100 }), 'sin_oferta'));
test('CP06 · caída 70 % y 50 % bajo otras tiendas → posible error (RN02)', () =>
  assert.equal(clasificarOferta({ precioActual: 30, mediana30d: 100, medianaOtras: 60 }), 'posible_error_precio'));
test('caída 70 % sin comparación con otras tiendas → liquidación real, no error', () =>
  assert.equal(clasificarOferta({ precioActual: 30, mediana30d: 100 }), 'liquidacion_real'));
test('RN03 · precio inflado previamente → descuento aparente', () =>
  assert.equal(clasificarOferta({ precioActual: 130, mediana30d: 190, baseline: 100, pico14d: 190 }), 'descuento_aparente'));
test('RN03 · si sigue por debajo de la base, es real', () =>
  assert.equal(clasificarOferta({ precioActual: 70, mediana30d: 190, baseline: 100, pico14d: 190 }), 'liquidacion_real'));
test('doble verificación para caídas > 60 %', () => { assert.ok(requiereVerificacion(100, 30)); assert.ok(!requiereVerificacion(100, 50)); });
test('puntaje: precio bajo el mínimo > precio inflado', () => {
  const a = puntajeOferta({ precio: 159, mediana: 329, minimo: 179, lista: 329, dias: 90 });
  const b = puntajeOferta({ precio: 270, mediana: 300, minimo: 250, lista: 600, dias: 60 });
  assert.equal(a, 100); assert.equal(b, 11);
});
test('analizarProducto detecta el escenario de liquidación', () => {
  const ahora = new Date('2026-11-26T12:00:00Z'); const h = [];
  for (let d = 60; d >= 1; d--) h.push({ precio: 100, capturado_en: new Date(ahora - d * 86400000) });
  h.push({ precio: 70, capturado_en: ahora });
  const r = analizarProducto(h, { ahora });
  assert.equal(r.tipo, 'liquidacion_real'); assert.equal(r.descuentoPct, 30);
});
test('analizarProducto detecta descuento aparente', () => {
  const ahora = new Date('2026-11-26T12:00:00Z'); const h = [];
  for (let d = 70; d >= 25; d--) h.push({ precio: 100, capturado_en: new Date(ahora - d * 86400000) });
  for (let d = 24; d >= 1; d--) h.push({ precio: 190, capturado_en: new Date(ahora - d * 86400000) });
  h.push({ precio: 130, capturado_en: ahora });
  assert.equal(analizarProducto(h, { ahora }).tipo, 'descuento_aparente');
});
