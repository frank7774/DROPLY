import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { asyncH, auth, soloAdmin, validar } from '../middlewares/index.js';
import * as A from '../controllers/auth.js';
import * as C from '../controllers/catalogo.js';
import * as U from '../controllers/usuario.js';
import * as D from '../controllers/admin.js';
import * as F from '../controllers/perfil.js';
import * as Q from '../controllers/asistente.js';
import * as K from '../controllers/cron.js';
import { pool } from '../models/db.js';
import { config } from '../config/index.js';

const r = Router();
const limiteLogin = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Demasiados intentos. Intenta más tarde.' } });
const h = asyncH;
r.get('/salud', h(async (_q, res) => { await pool.query('SELECT 1'); const avisos = []; if (config.jwtPorDefecto) avisos.push('Falta JWT_SECRET'); if (!config.cronSecret) avisos.push('Falta CRON_SECRET (las tareas programadas no funcionarán)'); if (config.env === 'production' && /localhost/.test(config.webUrl)) avisos.push('WEB_URL apunta a localhost'); res.json({ ok: true, servicio: 'droply-api', ...(avisos.length && { avisos }) }); }));
// Tareas programadas (Vercel Cron / GitHub Actions)
r.get('/cron/importar', K.protegerCron, h(K.cronImportar));
r.get('/cron/precios', K.protegerCron, h(K.cronPrecios));
// Autenticación
r.post('/auth/registro', limiteLogin, validar(A.esquemas.registro), h(A.registro));
r.post('/auth/login', limiteLogin, validar(A.esquemas.login), h(A.login));
r.post('/auth/verificar', validar(A.esquemas.token), h(A.verificar));
r.post('/auth/recuperar', limiteLogin, validar(A.esquemas.correo), h(A.recuperar));
r.post('/auth/restablecer', limiteLogin, validar(A.esquemas.restablecer), h(A.restablecer));
r.post('/auth/google', limiteLogin, validar(A.esquemas.google), h(A.google));
r.get('/auth/me', auth(), h(A.yo));
r.get('/config', h(C.configPublica));
r.post('/asistente', rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Demasiadas consultas. Espera un momento.' } }), auth(false), validar(Q.esquema), h(Q.preguntar));
// Catálogo público
r.get('/productos', validar(C.esquemas.busqueda, 'query'), h(C.productos));
r.get('/productos/:id', h(C.producto));
r.get('/productos/:id/historial', h(C.historial));
r.get('/productos/:id/imagen', h(C.imagen));
r.get('/ofertas', validar(C.esquemas.ofertas, 'query'), h(C.ofertas));
r.get('/categorias', h(C.categorias));
r.get('/tiendas', h(C.tiendas));
r.get('/estadisticas', h(C.estadisticas));
// Usuario
r.post('/seguimientos', auth(), validar(U.esquemas.seguir), h(U.seguir));
r.get('/seguimientos', auth(), h(U.seguimientos));
r.patch('/seguimientos/:id', auth(), validar(U.esquemas.editar), h(U.editarSeguimiento));
r.delete('/seguimientos/:id', auth(), h(U.quitarSeguimiento));
r.get('/notificaciones', auth(), h(U.notificaciones));
r.post('/notificaciones/leer', auth(), h(U.leerNotificaciones));
r.post('/ofertas/:id/reportes', auth(), validar(U.esquemas.reporte), h(U.reportar));
r.post('/telegram/vincular', auth(), h(U.vincularTelegram));
r.delete('/telegram/vinculo', auth(), h(U.desvincularTelegram));
r.post('/telegram/webhook', h(U.webhookTelegram));
// Teléfono / WhatsApp
r.put('/perfil/telefono', auth(), limiteLogin, validar(F.esquemas.telefono), h(F.guardarTelefono));
r.post('/perfil/telefono/verificar', auth(), limiteLogin, validar(F.esquemas.codigo), h(F.verificarTelefono));
r.delete('/perfil/telefono', auth(), h(F.quitarTelefono));
r.patch('/perfil/canales', auth(), validar(F.esquemas.canales), h(F.canales));
r.get('/whatsapp/webhook', F.verificarWebhook);
r.post('/whatsapp/webhook', h(F.recibirWebhook));
// Administración
const admin = [auth(), soloAdmin];
r.get('/admin/tiendas', ...admin, h(D.tiendas));
r.post('/admin/tiendas', ...admin, validar(D.esquemas.tienda), h(D.crearTienda));
r.patch('/admin/tiendas/:id', ...admin, validar(D.esquemas.tiendaEditar), h(D.editarTienda));
r.post('/admin/categorias', ...admin, validar(D.esquemas.categoria), h(D.crearCategoria));
r.get('/admin/usuarios', ...admin, h(D.usuarios));
r.patch('/admin/usuarios/:id', ...admin, validar(D.esquemas.usuario), h(D.editarUsuario));
r.get('/admin/parametros', ...admin, h(D.parametrosGet));
r.put('/admin/parametros', ...admin, validar(D.esquemas.parametros), h(D.parametrosPut));
r.post('/admin/simular', ...admin, validar(D.esquemas.simular), h(D.simular));
r.post('/admin/ciclo', ...admin, h(D.ejecutarCiclo));
r.post('/admin/importar', ...admin, h(D.iniciarImportacion));
r.get('/admin/diagnostico', ...admin, h(C.diagnosticoImagenes));
r.get('/admin/ajustes', ...admin, h(D.ajustesGet));
r.put('/admin/ajustes', ...admin, validar(D.esquemas.ajustes), h(D.ajustesPut));
r.get('/admin/importar', ...admin, h(D.estadoImportacion));
export default r;
