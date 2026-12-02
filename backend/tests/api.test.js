// Pruebas de integración (requieren PostgreSQL con el seed cargado y DATABASE_URL definido).
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { pool } from '../src/models/db.js';

const skip = !process.env.DATABASE_URL && 'define DATABASE_URL para ejecutar las pruebas de integración';
let server, base, tokenAdmin, tokenUser;
const api = async (ruta, { metodo = 'GET', cuerpo, token } = {}) => {
  const r = await fetch(base + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: cuerpo && JSON.stringify(cuerpo) });
  return { status: r.status, data: r.status === 204 ? null : await r.json() };
};
before(async () => { if (skip) return; server = app.listen(0); base = `http://localhost:${server.address().port}/api/v1`; });
after(async () => { if (skip) return; server.close(); await pool.end(); });

test('CP01/CP02 · registro válido y correo duplicado (RF01)', { skip }, async () => {
  const correo = `prueba${Date.now()}@correo.pe`;
  const a = await api('/auth/registro', { metodo: 'POST', cuerpo: { nombre: 'Usuario Prueba', correo, contrasena: 'Clave12345', consentimiento: true } });
  assert.equal(a.status, 201); assert.ok(a.data.token_verificacion);
  assert.equal((await api('/auth/registro', { metodo: 'POST', cuerpo: { nombre: 'Otro', correo, contrasena: 'Clave12345', consentimiento: true } })).status, 409);
  assert.equal((await api('/auth/registro', { metodo: 'POST', cuerpo: { nombre: 'Sin consentimiento', correo: 'x@y.pe', contrasena: 'Clave12345', consentimiento: false } })).status, 400);
  // RN04: sin verificar no puede seguir productos
  const l = await api('/auth/login', { metodo: 'POST', cuerpo: { correo, contrasena: 'Clave12345' } });
  assert.equal((await api('/seguimientos', { metodo: 'POST', token: l.data.token, cuerpo: { producto_id: 1 } })).status, 403);
  assert.equal((await api('/auth/verificar', { metodo: 'POST', cuerpo: { token: a.data.token_verificacion } })).status, 200);
  assert.equal((await api('/seguimientos', { metodo: 'POST', token: l.data.token, cuerpo: { producto_id: 1, precio_objetivo: 2000 } })).status, 201);
});
test('login de usuarios demo', { skip }, async () => {
  tokenAdmin = (await api('/auth/login', { metodo: 'POST', cuerpo: { correo: 'admin@droply.pe', contrasena: 'Droply2026!' } })).data.token;
  tokenUser = (await api('/auth/login', { metodo: 'POST', cuerpo: { correo: 'camila@droply.pe', contrasena: 'Droply2026!' } })).data.token;
  assert.ok(tokenAdmin && tokenUser);
  assert.equal((await api('/auth/login', { metodo: 'POST', cuerpo: { correo: 'camila@droply.pe', contrasena: 'mala' } })).status, 401);
});
test('CP03 · búsqueda con filtros (RF02)', { skip }, async () => {
  const r = await api('/productos?q=zapatillas&categoria=deportes');
  assert.equal(r.status, 200); assert.ok(r.data.length >= 3); assert.ok(r.data.every(p => /zapatillas/i.test(p.nombre)));
});
test('CP04 · historial de 90 días (RF05)', { skip }, async () => {
  const r = await api('/productos/1/historial?dias=90'); assert.equal(r.status, 200); assert.ok(r.data.length >= 85);
});
test('feed de ofertas clasifica los tres tipos (RF06, RF09)', { skip }, async () => {
  const real = await api('/ofertas?tipo=liquidacion_real'); const err = await api('/ofertas?tipo=posible_error_precio'); const ap = await api('/ofertas?tipo=descuento_aparente');
  assert.ok(real.data.length >= 4 && err.data.length >= 2 && ap.data.length >= 3);
  const feed = await api('/ofertas'); assert.ok(feed.data.every(o => o.tipo !== 'descuento_aparente'));
});
test('CP07 · seguimientos del usuario (RF07)', { skip }, async () => {
  const s = await api('/seguimientos', { metodo: 'POST', token: tokenUser, cuerpo: { producto_id: 3, precio_objetivo: 150 } });
  assert.equal(s.status, 201);
  assert.ok((await api('/seguimientos', { token: tokenUser })).data.some(x => x.producto_id === 3));
});
test('alerta por precio objetivo + doble verificación (RF08, OE3)', { skip }, async () => {
  await api('/seguimientos', { metodo: 'POST', token: tokenUser, cuerpo: { producto_id: 6, precio_objetivo: 1500 } });
  const antes = (await api('/notificaciones', { token: tokenUser })).data.length;
  const sim = await api('/admin/simular', { metodo: 'POST', token: tokenAdmin, cuerpo: { producto_id: 6, precio: 1100 } });
  assert.equal(sim.status, 200); assert.equal(sim.data.estado, 'registrada'); assert.equal(sim.data.verificado, false);
  const n = (await api('/notificaciones', { token: tokenUser })).data;
  assert.ok(n.length > antes && n[0].mensaje.includes('precio objetivo'));
});
test('RN09 · tres reportes ocultan la oferta', { skip }, async () => {
  const of = (await api('/ofertas?tipo=liquidacion_real')).data[0];
  const { rows } = await pool.query(`INSERT INTO usuarios (nombre, correo, contrasena_hash, correo_verificado) SELECT 'R'||g, 'r'||g||'-'||extract(epoch from now())::text||'@t.pe', 'x', TRUE FROM generate_series(1,2) g RETURNING id`);
  await pool.query('INSERT INTO reportes_oferta (oferta_id, usuario_id) SELECT $1, id FROM unnest($2::int[]) id', [of.id, rows.map(r => r.id)]);
  const r = await api(`/ofertas/${of.id}/reportes`, { metodo: 'POST', token: tokenUser, cuerpo: { motivo: 'Ya no está a ese precio' } });
  assert.equal(r.status, 201); assert.equal(r.data.oculta, true);
});
test('RN04/admin · rutas protegidas', { skip }, async () => {
  assert.equal((await api('/seguimientos')).status, 401);
  assert.equal((await api('/admin/tiendas', { token: tokenUser })).status, 403);
  assert.equal((await api('/admin/tiendas', { token: tokenAdmin })).status, 200);
});
test('vinculación de Telegram por deep link', { skip }, async () => {
  const v = await api('/telegram/vincular', { metodo: 'POST', token: tokenUser });
  assert.match(v.data.enlace, /^https:\/\/t\.me\/.+\?start=[A-F0-9]{10}$/);
  await api('/telegram/webhook', { metodo: 'POST', cuerpo: { message: { text: `/start ${v.data.codigo}`, chat: { id: 987654 } } } });
  assert.equal((await api('/auth/me', { token: tokenUser })).data.telegram_vinculado, true);
});
test('OE3 · caída > 60 % se descarta si la segunda captura no la confirma, y se acepta si la confirma', { skip }, async () => {
  const { registrarCaptura } = await import('../src/workers/colector.js');
  const sinConfirmar = await registrarCaptura(7, { precio: 20, disponible: true }, { verificar: async () => ({ precio: 190, disponible: true }) });
  assert.equal(sinConfirmar.estado, 'descartada');
  const sinStock = await registrarCaptura(7, { precio: 20, disponible: true }, { verificar: async () => ({ precio: 20, disponible: false }) });
  assert.equal(sinStock.estado, 'descartada');
  const ok = await registrarCaptura(7, { precio: 20, disponible: true }, { verificar: async c => c });
  assert.equal(ok.estado, 'registrada'); assert.equal(ok.verificado, true);
});

test('teléfono: código por WhatsApp (simulado), verificación y activación del canal', { skip }, async () => {
  const bad = await api('/perfil/telefono', { metodo: 'PUT', token: tokenUser, cuerpo: { telefono: '123' } }); assert.equal(bad.status, 400);
  const r = await api('/perfil/telefono', { metodo: 'PUT', token: tokenUser, cuerpo: { telefono: '987 654 321' } });
  assert.equal(r.status, 200); assert.equal(r.data.telefono, '+51987654321'); assert.match(r.data.codigo_demo, /^\d{6}$/);
  assert.equal((await api('/perfil/telefono/verificar', { metodo: 'POST', token: tokenUser, cuerpo: { codigo: '000000' } })).status, 400);
  const ok = await api('/perfil/telefono/verificar', { metodo: 'POST', token: tokenUser, cuerpo: { codigo: r.data.codigo_demo } });
  assert.equal(ok.status, 200); assert.equal(ok.data.usuario.whatsapp_activo, true);
  assert.equal((await api('/perfil/canales', { metodo: 'PATCH', token: tokenUser, cuerpo: { whatsapp: false } })).data.whatsapp_activo, false);
});
test('alerta llega también por WhatsApp cuando el canal está activo', { skip }, async () => {
  await api('/perfil/canales', { metodo: 'PATCH', token: tokenUser, cuerpo: { whatsapp: true } });
  await api('/seguimientos', { metodo: 'POST', token: tokenUser, cuerpo: { producto_id: 9, precio_objetivo: 99999 } });
  await api('/admin/simular', { metodo: 'POST', token: tokenAdmin, cuerpo: { producto_id: 9, precio: 150 } });
  assert.ok((await api('/notificaciones', { token: tokenUser })).data.some(n => n.canal === 'whatsapp'));
});
test('configuración pública y Google sin configurar', { skip }, async () => {
  assert.equal((await api('/config')).status, 200);
  assert.equal((await api('/auth/google', { metodo: 'POST', cuerpo: { credential: 'x'.repeat(30) } })).status, 503);
});

test('asistente sin IA: modo básico con productos reales de la base', { skip }, async () => {
  const r = await api('/asistente', { metodo: 'POST', cuerpo: { mensaje: 'busco zapatillas baratas' } });
  assert.equal(r.status, 200); assert.equal(r.data.modo, 'basico'); assert.match(r.data.respuesta, /Zapatillas/i); assert.ok(r.data.productos.length > 0);
  assert.equal((await api('/asistente', { metodo: 'POST', cuerpo: { mensaje: '' } })).status, 400);
});
test('asistente con IA gratuita (servidor compatible con OpenAI simulado)', { skip }, async () => {
  const http = await import('node:http'); const { config } = await import('../src/config/index.js');
  let recibido; const mock = http.createServer((req, res) => { let b = ''; req.on('data', d => (b += d)); req.on('end', () => { recibido = JSON.parse(b); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ choices: [{ message: { content: 'Te recomiendo las Nike con 30 % de descuento.' } }] })); }); });
  await new Promise(r => mock.listen(0, r)); const antes = { ...config.ia };
  Object.assign(config.ia, { proveedor: 'ollama', url: `http://localhost:${mock.address().port}/v1`, apiKey: '', modelo: 'prueba' });
  const r = await api('/asistente', { metodo: 'POST', token: tokenUser, cuerpo: { mensaje: '¿hay zapatillas Nike en oferta?' } });
  Object.assign(config.ia, antes); mock.close();
  assert.equal(r.data.modo, 'ia'); assert.match(r.data.respuesta, /Nike/);
  assert.match(recibido.messages[0].content, /CONTEXTO/); assert.equal(recibido.model, 'prueba');
});
test('WhatsApp entrante: responde dudas, BAJA/ALTA y número desconocido', { skip }, async () => {
  const { procesarMensajeWhatsApp } = await import('../src/services/asistente.js');
  assert.match(await procesarMensajeWhatsApp('+51987654321', 'hola'), /asistente de Droply/);
  assert.match(await procesarMensajeWhatsApp('+51987654321', 'zapatillas'), /Zapatillas|rebajas/i);
  assert.match(await procesarMensajeWhatsApp('+51987654321', 'BAJA'), /dejaste de recibir/);
  assert.equal((await api('/auth/me', { token: tokenUser })).data.whatsapp_activo, false);
  assert.match(await procesarMensajeWhatsApp('+51987654321', 'alta'), /reactivadas/);
  assert.match(await procesarMensajeWhatsApp('+51900000000', 'hola'), /no está vinculado/);
});
test('Admin → Integraciones: se guardan en BD, se enmascaran y se aplican en caliente', { skip }, async () => {
  assert.equal((await api('/admin/ajustes', { token: tokenUser })).status, 403);
  const r = await api('/admin/ajustes', { metodo: 'PUT', token: tokenAdmin, cuerpo: { GOOGLE_CLIENT_ID: 'prueba123.apps.googleusercontent.com', IA_API_KEY: 'clave-secreta-9876' } });
  assert.equal(r.status, 200); assert.equal(r.data.find(x => x.clave === 'IA_API_KEY').valor, '••••9876');
  assert.equal((await api('/config')).data.googleClientId, 'prueba123.apps.googleusercontent.com'); assert.equal((await api('/config')).data.ia.activa, true);
  await api('/admin/ajustes', { metodo: 'PUT', token: tokenAdmin, cuerpo: { GOOGLE_CLIENT_ID: '', IA_API_KEY: '' } });
  assert.equal((await api('/config')).data.googleClientId, null);
});
test('diagnóstico de imágenes (admin)', { skip }, async () => {
  const r = await api('/admin/diagnostico', { token: tokenAdmin }); assert.equal(r.status, 200); assert.ok(r.data.productos >= 48);
});
