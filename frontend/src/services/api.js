import { demoApi } from './demo.js';

export const DEMO = import.meta.env.VITE_DEMO === 'true';
const BASE = import.meta.env.VITE_API_URL || '/api/v1';
let token = null;
try { token = localStorage.getItem('droply_token'); } catch { /* almacenamiento no disponible */ }
export const guardarToken = t => { token = t; try { t ? localStorage.setItem('droply_token', t) : localStorage.removeItem('droply_token'); } catch { /* ignorar */ } };
export const hayToken = () => !!token;

async function req(ruta, { metodo = 'GET', cuerpo, params } = {}) {
  const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== false)).toString() : '';
  const r = await fetch(BASE + ruta + (qs === '?' ? '' : qs), { method: metodo, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  if (r.status === 204) return null;
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.error || 'Ocurrió un error.'); e.status = r.status; throw e; }
  return data;
}
const abs = u => (u && u.startsWith('/api/') && import.meta.env.VITE_API_URL ? new URL(import.meta.env.VITE_API_URL, location.origin).origin + u : u);
const fixImg = p => (p ? { ...p, imagen_url: abs(p.imagen_url) } : p);
const normalizarOferta = o => ({ id: o.producto_id, oferta_id: o.id, nombre: o.producto, marca: o.marca, tienda: o.tienda, categoria: o.categoria, categoria_slug: o.categoria_slug, imagen_url: abs(o.imagen_url), imagen_directa: o.imagen_directa, url: o.url,
  precio_actual: o.precio_oferta, mediana_30d: o.precio_mediana_30d, descuento_pct: o.descuento_pct, oferta_tipo: o.tipo, puntaje: o.puntaje, verificada_en: o.verificada_en });

const real = {
  estadisticas: () => req('/estadisticas'), categorias: () => req('/categorias'), tiendas: () => req('/tiendas'),
  ofertas: async p => (await req('/ofertas', { params: p })).map(normalizarOferta),
  productos: async p => (await req('/productos', { params: p })).map(fixImg), producto: async id => { const r = await req(`/productos/${id}`); return fixImg(r); },
  config: () => req('/config'), asistente: (mensaje, historial) => req('/asistente', { metodo: 'POST', cuerpo: { mensaje, historial } }), google: (credential, consentimiento) => req('/auth/google', { metodo: 'POST', cuerpo: { credential, consentimiento } }),
  guardarTelefono: telefono => req('/perfil/telefono', { metodo: 'PUT', cuerpo: { telefono } }), verificarTelefono: codigo => req('/perfil/telefono/verificar', { metodo: 'POST', cuerpo: { codigo } }),
  canalesPerfil: whatsapp => req('/perfil/canales', { metodo: 'PATCH', cuerpo: { whatsapp } }), quitarTelefono: () => req('/perfil/telefono', { metodo: 'DELETE' }), historial: (id, dias = 90) => req(`/productos/${id}/historial`, { params: { dias } }),
  login: (correo, contrasena) => req('/auth/login', { metodo: 'POST', cuerpo: { correo, contrasena } }),
  registro: b => req('/auth/registro', { metodo: 'POST', cuerpo: b }), verificar: t => req('/auth/verificar', { metodo: 'POST', cuerpo: { token: t } }),
  me: () => req('/auth/me'), recuperar: correo => req('/auth/recuperar', { metodo: 'POST', cuerpo: { correo } }),
  restablecer: (t, contrasena) => req('/auth/restablecer', { metodo: 'POST', cuerpo: { token: t, contrasena } }),
  seguimientos: () => req('/seguimientos'), seguir: (producto_id, precio_objetivo) => req('/seguimientos', { metodo: 'POST', cuerpo: { producto_id, precio_objetivo: precio_objetivo || null } }),
  editarSeguimiento: (id, b) => req(`/seguimientos/${id}`, { metodo: 'PATCH', cuerpo: b }), quitarSeguimiento: id => req(`/seguimientos/${id}`, { metodo: 'DELETE' }),
  notificaciones: () => req('/notificaciones'), leerNotificaciones: () => req('/notificaciones/leer', { metodo: 'POST' }),
  reportar: (id, motivo) => req(`/ofertas/${id}/reportes`, { metodo: 'POST', cuerpo: { motivo } }),
  vincularTelegram: () => req('/telegram/vincular', { metodo: 'POST' }), desvincularTelegram: () => req('/telegram/vinculo', { metodo: 'DELETE' }),
  admin: {
    tiendas: () => req('/admin/tiendas'), crearTienda: b => req('/admin/tiendas', { metodo: 'POST', cuerpo: b }), editarTienda: (id, b) => req(`/admin/tiendas/${id}`, { metodo: 'PATCH', cuerpo: b }),
    usuarios: () => req('/admin/usuarios'), editarUsuario: (id, b) => req(`/admin/usuarios/${id}`, { metodo: 'PATCH', cuerpo: b }),
    parametros: () => req('/admin/parametros'), guardarParametros: b => req('/admin/parametros', { metodo: 'PUT', cuerpo: b }),
    ajustes: () => req('/admin/ajustes'), guardarAjustes: b => req('/admin/ajustes', { metodo: 'PUT', cuerpo: b }), diagnostico: () => req('/admin/diagnostico'),
    importar: () => req('/admin/importar', { metodo: 'POST', cuerpo: {} }), estadoImportacion: () => req('/admin/importar'),
    simular: (producto_id, precio) => req('/admin/simular', { metodo: 'POST', cuerpo: { producto_id, precio } }), ciclo: () => req('/admin/ciclo', { metodo: 'POST' }),
  },
};
export const api = DEMO ? demoApi : real;
