import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { uno, query } from '../models/db.js';
import { config } from '../config/index.js';
import { HttpError, z } from '../middlewares/index.js';
import { enviarCorreo } from '../services/notificador.js';
import { OAuth2Client } from 'google-auth-library';
import { normalizarTelefono } from './perfil.js';

export const esquemas = {
  registro: z.object({ nombre: z.string().trim().min(2).max(150), correo: z.string().trim().toLowerCase().email().max(150), contrasena: z.string().min(8, 'mínimo 8 caracteres').max(100), telefono: z.string().max(25).optional(), consentimiento: z.literal(true, { errorMap: () => ({ message: 'debes aceptar la política de privacidad (Ley N.º 29733)' }) }) }),
  login: z.object({ correo: z.string().trim().toLowerCase().email(), contrasena: z.string().min(1) }),
  token: z.object({ token: z.string().min(10) }),
  correo: z.object({ correo: z.string().trim().toLowerCase().email() }),
  google: z.object({ credential: z.string().min(20), consentimiento: z.boolean().optional() }),
  restablecer: z.object({ token: z.string().min(10), contrasena: z.string().min(8).max(100) }),
};
const rand = n => crypto.randomBytes(n).toString('hex');
export const publico = u => ({ id: u.id, nombre: u.nombre, correo: u.correo, plan: u.plan, rol: u.rol, correo_verificado: u.correo_verificado, telegram_vinculado: !!u.telegram_id, telefono: u.telefono || null, telefono_verificado: !!u.telefono_verificado, whatsapp_activo: !!u.whatsapp_activo, google: !!u.google_id });
const firmar = u => { if (config.env === 'production' && config.jwtPorDefecto) throw new HttpError(500, 'Falta configurar JWT_SECRET en el servidor.'); return jwt.sign({ id: u.id, rol: u.rol }, config.jwtSecret, { expiresIn: config.jwtExpira }); };

export async function registro(req, res) {
  const { nombre, correo, contrasena } = req.body;
  const token = rand(24);
  const tel = req.body.telefono ? normalizarTelefono(req.body.telefono) : null;
  if (req.body.telefono && !tel) throw new HttpError(400, 'telefono: número no válido (ej. 987654321 o +51987654321)');
  const u = await uno(`INSERT INTO usuarios (nombre, correo, contrasena_hash, token_verificacion, telefono, consentimiento_en) VALUES ($1,$2,$3,$4,$5,NOW()) RETURNING *`,
    [nombre, correo, await bcrypt.hash(contrasena, 10), token, tel]);
  await enviarCorreo(correo, 'Verifica tu correo en Droply', `Hola ${nombre}, confirma tu correo: ${config.webUrl}/verificar?token=${token}`);
  res.status(201).json({ mensaje: 'Cuenta creada. Revisa tu correo para verificarla.', usuario: publico(u), ...(config.env !== 'production' && { token_verificacion: token }) });
}
export async function login(req, res) {
  const u = await uno('SELECT * FROM usuarios WHERE correo = $1', [req.body.correo]);
  if (!u || !(await bcrypt.compare(req.body.contrasena, u.contrasena_hash))) throw new HttpError(401, 'Correo o contraseña incorrectos.');
  res.json({ token: firmar(u), usuario: publico(u) });
}
export async function verificar(req, res) {
  const u = await uno(`UPDATE usuarios SET correo_verificado = TRUE, token_verificacion = NULL WHERE token_verificacion = $1 RETURNING *`, [req.body.token]);
  if (!u) throw new HttpError(400, 'El enlace de verificación no es válido.');
  res.json({ mensaje: 'Correo verificado.', usuario: publico(u) });
}
export async function yo(req, res) {
  const u = await uno('SELECT * FROM usuarios WHERE id = $1', [req.usuario.id]);
  if (!u) throw new HttpError(401, 'Usuario no encontrado.');
  res.json(publico(u));
}
export async function recuperar(req, res) {
  const token = rand(24);
  const u = await uno('UPDATE usuarios SET token_recuperacion = $1 WHERE correo = $2 RETURNING nombre, correo', [token, req.body.correo]);
  if (u) await enviarCorreo(u.correo, 'Recupera tu contraseña', `Restablece tu contraseña: ${config.webUrl}/restablecer?token=${token}`);
  res.json({ mensaje: 'Si el correo existe, enviaremos instrucciones.', ...(u && config.env !== 'production' && { token_recuperacion: token }) });
}
export async function restablecer(req, res) {
  const u = await uno('UPDATE usuarios SET contrasena_hash = $1, token_recuperacion = NULL WHERE token_recuperacion = $2 RETURNING id', [await bcrypt.hash(req.body.contrasena, 10), req.body.token]);
  if (!u) throw new HttpError(400, 'El enlace no es válido o ya fue usado.');
  res.json({ mensaje: 'Contraseña actualizada.' });
}

export async function google(req, res) {
  if (!config.google.clientId) throw new HttpError(503, 'El acceso con Google no está configurado (GOOGLE_CLIENT_ID).');
  const cli = new OAuth2Client(config.google.clientId);
  let p; try { p = (await cli.verifyIdToken({ idToken: req.body.credential, audience: config.google.clientId })).getPayload(); } catch { throw new HttpError(401, 'No se pudo validar tu cuenta de Google.'); }
  if (!p?.email || !p.email_verified) throw new HttpError(401, 'Tu correo de Google no está verificado.');
  const correo = p.email.toLowerCase();
  let u = await uno('SELECT * FROM usuarios WHERE google_id = $1 OR correo = $2 ORDER BY (google_id = $1) DESC LIMIT 1', [p.sub, correo]);
  if (!u) {
    if (req.body.consentimiento !== true) throw new HttpError(400, 'Debes aceptar el tratamiento de tus datos personales (Ley N.º 29733).');
    u = await uno(`INSERT INTO usuarios (nombre, correo, contrasena_hash, correo_verificado, google_id, consentimiento_en) VALUES ($1,$2,$3,TRUE,$4,NOW()) RETURNING *`,
      [p.name || correo.split('@')[0], correo, await bcrypt.hash(rand(24), 10), p.sub]);
  } else if (!u.google_id || !u.correo_verificado) u = await uno('UPDATE usuarios SET google_id = COALESCE(google_id, $1), correo_verificado = TRUE WHERE id = $2 RETURNING *', [p.sub, u.id]);
  res.json({ token: firmar(u), usuario: publico(u) });
}
