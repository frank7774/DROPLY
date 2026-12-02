// Modo demostración: misma API que el backend, pero en memoria (sin servidor) usando el mismo motor de detección.
import { generarCatalogo } from '../../../backend/src/demo/catalogo.js';
import { analizarProducto, mediana } from '../../../backend/src/services/detection.js';

const wait = (v, ms = 120) => new Promise(r => setTimeout(() => r(structuredClone(v)), ms));
const fallar = (m, status = 400) => Promise.reject(Object.assign(new Error(m), { status }));
const cat = generarCatalogo(new Date());
const tiendas = cat.tiendas, categorias = cat.categorias;
const ofertas = new Map(); let ofertaSeq = 1;
let usuarios = [
  { id: 1, nombre: 'Administrador', correo: 'admin@droply.pe', contrasena: 'Droply2026!', plan: 'premium', rol: 'admin', correo_verificado: true, telegram_id: null, telefono: null, telefono_verificado: false, whatsapp_activo: false, google: false },
  { id: 2, nombre: 'Camila Demo', correo: 'camila@droply.pe', contrasena: 'Droply2026!', plan: 'gratuito', rol: 'usuario', correo_verificado: true, telegram_id: null, telefono: null, telefono_verificado: false, whatsapp_activo: false, google: false },
];
let sesion = null, seguimientos = [], notifs = [], seqSeg = 1, seqNot = 1;
const parametros = [
  ['umbral_liquidacion', 0.15, 'RN01: caída mínima frente a la mediana de 30 días'], ['umbral_error', 0.5, 'RN02: caída mínima frente a la mediana de 30 días'],
  ['umbral_error_otras', 0.4, 'RN02: diferencia mínima frente a otras tiendas'], ['umbral_inflado', 0.15, 'RN03: alza previa considerada artificial'],
  ['umbral_verificacion', 0.6, 'Caída que exige segunda captura'], ['horas_por_confirmar', 24, 'RN08'], ['reportes_para_ocultar', 3, 'RN09'],
  ['limite_seguimientos_gratuito', 20, 'RN05'], ['limite_alertas_dia_gratuito', 10, 'RN05'],
].map(([clave, valor, descripcion]) => ({ clave, valor, descripcion }));
const P = () => Object.fromEntries(parametros.map(p => [p.clave, p.valor]));

function analizar(p) {
  const otras = cat.productos.filter(x => x.clave_comparacion === p.clave_comparacion && x.id !== p.id).map(x => x.historial.at(-1).precio);
  return analizarProducto(p.historial, { medianaOtras: mediana(otras), ahora: new Date(p.historial.at(-1).capturado_en) }, P());
}
function refrescarOferta(p) {
  const a = analizar(p); const previa = ofertas.get(p.id);
  if (a.tipo === 'sin_oferta') { ofertas.delete(p.id); return null; }
  if (previa && previa.tipo === a.tipo && Math.abs(previa.precio - a.precioActual) / a.precioActual < 0.01) return previa;
  const o = { id: ofertaSeq++, tipo: a.tipo, precio: a.precioActual, descuento_pct: Math.max(0, a.descuentoPct), puntaje: a.puntaje, mediana: a.mediana30d, reportes: 0, estado: 'activa' };
  ofertas.set(p.id, o); return o;
}
cat.productos.forEach(refrescarOferta);

const vista = p => {
  const t = tiendas.find(x => x.id === p.tienda_id), c = categorias.find(x => x.slug === p.categoria_slug), u = p.historial.at(-1), o = ofertas.get(p.id);
  const lista = Math.round(Math.max(...p.historial.slice(-30).map(h => h.precio)) * 1.12);
  const ult30 = p.historial.filter(h => Date.now() - new Date(h.capturado_en) < 30 * 864e5).map(h => h.precio);
  return { id: p.id, nombre: p.nombre, marca: p.marca, url: p.url, tienda_id: t.id, tienda: t.nombre, categoria: c.nombre, categoria_slug: c.slug, clave_comparacion: p.clave_comparacion,
    precio_actual: u.precio, precio_lista: lista, descuento_anunciado_pct: lista > u.precio ? Math.round((1 - u.precio / lista) * 1000) / 10 : null, imagen_url: null, disponible: true, verificada_en: u.capturado_en, mediana_30d: mediana(ult30), minimo_90d: Math.min(...p.historial.map(h => h.precio)),
    oferta_id: o && o.estado === 'activa' ? o.id : null, oferta_tipo: o && o.estado === 'activa' ? o.tipo : null, descuento_pct: o && o.estado === 'activa' ? o.descuento_pct : null, puntaje: o && o.estado === 'activa' ? o.puntaje : null };
};
const exigir = () => { if (!sesion) throw Object.assign(new Error('Debes iniciar sesión.'), { status: 401 }); return sesion; };
const publico = u => ({ id: u.id, nombre: u.nombre, correo: u.correo, plan: u.plan, rol: u.rol, correo_verificado: u.correo_verificado, telegram_vinculado: !!u.telegram_id, telefono: u.telefono || null, telefono_verificado: !!u.telefono_verificado, whatsapp_activo: !!u.whatsapp_activo, google: !!u.google });
const normTel = t => { const s = String(t || '').replace(/[\s().-]/g, ''); if (/^9\d{8}$/.test(s)) return `+51${s}`; if (/^519\d{8}$/.test(s)) return `+${s}`; return /^\+\d{8,15}$/.test(s) ? s : null; };
let codigoTel = null;
const exigirAdmin = () => { if (exigir().rol !== 'admin') throw Object.assign(new Error('Solo administradores.'), { status: 403 }); };
const envolver = fn => async (...a) => { try { return await wait(fn(...a)); } catch (e) { return Promise.reject(e); } };

function orden(lista, o) {
  const f = { precio_asc: (a, b) => a.precio_actual - b.precio_actual, precio_desc: (a, b) => b.precio_actual - a.precio_actual, descuento: (a, b) => Math.max(b.descuento_pct ?? 0, b.descuento_anunciado_pct ?? 0) - Math.max(a.descuento_pct ?? 0, a.descuento_anunciado_pct ?? 0), nombre: (a, b) => a.nombre.localeCompare(b.nombre) }[o] || ((a, b) => (b.puntaje ?? -1) - (a.puntaje ?? -1) || a.nombre.localeCompare(b.nombre));
  return lista.sort(f);
}
export const demoApi = {
  estadisticas: envolver(() => ({ productos: cat.productos.length, tiendas: tiendas.length, capturas: cat.productos.reduce((s, p) => s + p.historial.length, 0), ofertas: cat.productos.map(vista).filter(p => p.oferta_tipo && p.oferta_tipo !== 'descuento_aparente').length })),
  categorias: envolver(() => categorias), tiendas: envolver(() => tiendas),
  ofertas: envolver(({ tipo, categoria, orden: o, limite = 30 } = {}) => orden(cat.productos.map(vista).filter(p => p.oferta_tipo && (tipo ? p.oferta_tipo === tipo : p.oferta_tipo !== 'descuento_aparente') && (!categoria || p.categoria_slug === categoria)), o).slice(0, limite)),
  productos: envolver(({ q, categoria, tienda, min, max, solo_ofertas, con_descuento, orden: o, limite = 24 } = {}) => orden(cat.productos.map(vista).filter(p =>
    (!q || (p.nombre + p.marca).toLowerCase().includes(q.toLowerCase())) && (!categoria || p.categoria_slug === categoria) && (!tienda || p.tienda_id === Number(tienda)) && (!min || p.precio_actual >= Number(min)) && (!max || p.precio_actual <= Number(max))
    && (!solo_ofertas || (p.oferta_tipo && p.oferta_tipo !== 'descuento_aparente')) && (!con_descuento || (p.oferta_tipo && p.oferta_tipo !== 'descuento_aparente') || (p.descuento_anunciado_pct ?? 0) >= 20)), o).slice(0, limite)),
  producto: envolver(id => { const p = cat.productos.find(x => x.id === Number(id)); if (!p) throw Object.assign(new Error('Producto no encontrado.'), { status: 404 });
    return { ...vista(p), comparacion: cat.productos.filter(x => x.clave_comparacion === p.clave_comparacion && x.id !== p.id).map(vista).map(o => ({ id: o.id, tienda: o.tienda, precio_actual: o.precio_actual, url: o.url, oferta_tipo: o.oferta_tipo })).sort((a, b) => a.precio_actual - b.precio_actual) }; }),
  historial: envolver((id, dias = 90) => cat.productos.find(x => x.id === Number(id)).historial.filter(h => Date.now() - new Date(h.capturado_en) < dias * 864e5).map(h => ({ fecha: h.capturado_en, precio: h.precio, disponible: true }))),
  login: envolver((correo, contrasena) => { const u = usuarios.find(x => x.correo === correo.trim().toLowerCase() && x.contrasena === contrasena); if (!u) throw Object.assign(new Error('Correo o contraseña incorrectos.'), { status: 401 }); sesion = u; return { token: 'demo', usuario: publico(u) }; }),
  registro: envolver(b => { if (usuarios.some(u => u.correo === b.correo.toLowerCase())) throw Object.assign(new Error('El registro ya existe.'), { status: 409 });
    const u = { id: usuarios.length + 1, nombre: b.nombre, correo: b.correo.toLowerCase(), contrasena: b.contrasena, plan: 'gratuito', rol: 'usuario', correo_verificado: true, telegram_id: null }; usuarios.push(u);
    return { mensaje: 'Cuenta creada (en la demo el correo se verifica automáticamente).', usuario: publico(u), token_verificacion: 'demo' }; }),
  config: envolver(() => ({ googleClientId: 'demo', asistente: true, ia: { activa: false }, whatsapp: false, telegram: false, telegramBot: 'DroplyBot' })),
  asistente: envolver(mensaje => {
    const t = mensaje.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const ks = t.split(/\W+/).filter(w => w.length > 3 && !['quiero', 'busco', 'oferta', 'ofertas', 'hola', 'precio', 'tienen'].includes(w));
    let lista = cat.productos.map(vista).filter(p => ks.some(k => (p.nombre + p.marca).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(k)));
    const hallado = lista.length > 0; if (!hallado) lista = orden(cat.productos.map(vista).filter(p => p.oferta_tipo && p.oferta_tipo !== 'descuento_aparente'), 'descuento');
    lista = lista.slice(0, 4); const prods = lista.map(p => ({ id: p.id, nombre: p.nombre, tienda: p.tienda, precio: p.precio_actual, antes: p.mediana_30d, descuento: Math.round(p.descuento_pct ?? p.descuento_anunciado_pct ?? 0), tipo: p.oferta_tipo }));
    if (/^(hola|buenas|hey)/.test(t) && !ks.length) return { respuesta: '¡Hola! Soy el asistente de Droply 👋 Pregúntame por un producto o escribe "ofertas".', productos: [], modo: 'basico' };
    return { respuesta: `${hallado ? 'Esto encontré:' : 'Estas son las mejores rebajas ahora:'}\n${prods.map((p, i) => `${i + 1}. ${p.nombre} (${p.tienda}) — S/ ${p.precio.toFixed(2)}${p.descuento ? ` (−${p.descuento} %)` : ''}`).join('\n')}\nEl precio final y el stock los confirma la tienda.`, productos: prods, modo: 'basico' };
  }),
  google: envolver((_c, consentimiento) => { if (consentimiento !== true) throw Object.assign(new Error('Debes aceptar el tratamiento de tus datos personales (Ley N.º 29733).'), { status: 400 }); sesion = usuarios[1]; sesion.google = true; return { token: 'demo', usuario: publico(sesion) }; }),
  guardarTelefono: envolver(t => { const n = normTel(t); if (!n) throw Object.assign(new Error('Número no válido. Ejemplo: 987654321 o +51987654321.'), { status: 400 }); exigir(); Object.assign(sesion, { telefono: n, telefono_verificado: false, whatsapp_activo: false }); codigoTel = '123456'; return { mensaje: 'Te enviamos un código de 6 dígitos por WhatsApp.', telefono: n, codigo_demo: codigoTel }; }),
  verificarTelefono: envolver(c => { exigir(); if (c !== codigoTel) throw Object.assign(new Error('Código incorrecto.'), { status: 400 }); Object.assign(sesion, { telefono_verificado: true, whatsapp_activo: true }); return { mensaje: 'Número verificado. Las alertas por WhatsApp quedaron activas.', usuario: publico(sesion) }; }),
  canalesPerfil: envolver(w => { exigir(); if (w && !sesion.telefono_verificado) throw Object.assign(new Error('Primero verifica tu número de teléfono.'), { status: 400 }); sesion.whatsapp_activo = w; return publico(sesion); }),
  quitarTelefono: envolver(() => { exigir(); Object.assign(sesion, { telefono: null, telefono_verificado: false, whatsapp_activo: false }); return null; }),
  verificar: envolver(() => ({ mensaje: 'Correo verificado.' })), me: envolver(() => publico(exigir())),
  recuperar: envolver(() => ({ mensaje: 'Si el correo existe, enviaremos instrucciones.' })), restablecer: envolver(() => ({ mensaje: 'Contraseña actualizada.' })),
  seguimientos: envolver(() => { const u = exigir(); return seguimientos.filter(s => s.usuario_id === u.id).map(s => { const p = vista(cat.productos.find(x => x.id === s.producto_id)); return { ...s, nombre: p.nombre, tienda: p.tienda, url: p.url, precio_actual: p.precio_actual, oferta_tipo: p.oferta_tipo, descuento_pct: p.descuento_pct }; }).reverse(); }),
  seguir: envolver((producto_id, objetivo) => { const u = exigir(); const lim = P()[`limite_seguimientos_${u.plan === 'premium' ? 'premium' : 'gratuito'}`] ?? 20;
    let s = seguimientos.find(x => x.usuario_id === u.id && x.producto_id === producto_id);
    if (!s && seguimientos.filter(x => x.usuario_id === u.id).length >= lim) throw Object.assign(new Error(`Tu plan permite seguir hasta ${lim} productos (RN05).`), { status: 403 });
    if (s) { s.precio_objetivo = objetivo || null; s.activa = true; } else { s = { id: seqSeg++, usuario_id: u.id, producto_id, precio_objetivo: objetivo || null, activa: true }; seguimientos.push(s); } return s; }),
  editarSeguimiento: envolver((id, b) => { const s = seguimientos.find(x => x.id === id); Object.assign(s, b); return s; }),
  quitarSeguimiento: envolver(id => { seguimientos = seguimientos.filter(x => x.id !== id); return null; }),
  notificaciones: envolver(() => notifs.filter(n => n.usuario_id === exigir().id).sort((a, b) => b.id - a.id)),
  leerNotificaciones: envolver(() => { notifs.forEach(n => { n.leida = true; }); return null; }),
  reportar: envolver((ofertaId, motivo) => { exigir(); const o = [...ofertas.values()].find(x => x.id === ofertaId); o.reportes++; const oculta = o.reportes >= (P().reportes_para_ocultar ?? 3); if (oculta) o.estado = 'oculta'; return { reportes: o.reportes, oculta, motivo }; }),
  vincularTelegram: envolver(() => { exigir(); return { codigo: 'DEMO1234AB', enlace: 'https://t.me/DroplyBot?start=DEMO1234AB' }; }),
  desvincularTelegram: envolver(() => { sesion.telegram_id = null; return null; }),
  admin: {
    tiendas: envolver(() => { exigirAdmin(); return tiendas.map(t => ({ ...t, adaptador: 'demo', activa: true, frecuencia_minutos: 60 })); }),
    crearTienda: envolver(b => { exigirAdmin(); return { id: 99, ...b }; }), editarTienda: envolver((id, b) => ({ id, ...b })),
    usuarios: envolver(() => { exigirAdmin(); return usuarios.map(u => ({ ...publico(u), creado_en: new Date().toISOString() })); }),
    editarUsuario: envolver((id, b) => { exigirAdmin(); Object.assign(usuarios.find(u => u.id === id), b); return { id }; }),
    parametros: envolver(() => { exigirAdmin(); return parametros; }),
    guardarParametros: envolver(b => { exigirAdmin(); parametros.forEach(p => { if (b[p.clave] != null) p.valor = b[p.clave]; }); cat.productos.forEach(refrescarOferta); return { ok: true }; }),
    simular: envolver((producto_id, precio) => { exigirAdmin(); const p = cat.productos.find(x => x.id === producto_id); const previo = p.historial.at(-1).precio;
      if (1 - precio / previo > (P().umbral_verificacion ?? 0.6)) { /* la segunda captura confirma el precio */ }
      p.historial.push({ precio, disponible: true, capturado_en: new Date().toISOString() }); const o = refrescarOferta(p);
      if (o && o.tipo !== 'descuento_aparente') seguimientos.filter(s => s.producto_id === p.id).forEach(s => ['correo', ...(usuarios.find(u => u.id === s.usuario_id)?.whatsapp_activo ? ['whatsapp'] : [])].forEach(canal => notifs.push({ id: seqNot++, usuario_id: s.usuario_id, oferta_id: o.id, producto_id: p.id, canal, leida: false, enviada_en: new Date().toISOString(),
        mensaje: `${s.precio_objetivo && precio <= s.precio_objetivo ? '🎯 Alcanzó tu precio objetivo' : '🔥 Oferta detectada'}: ${p.nombre}\nAhora S/ ${precio.toFixed(2)} (−${o.descuento_pct.toFixed(0)} % vs. mediana de 30 días)` })));
      return { productoId: producto_id, estado: 'registrada', verificado: 1 - precio / previo > (P().umbral_verificacion ?? 0.6), oferta: o }; }),
    ajustes: envolver(() => [{ clave: 'GOOGLE_CLIENT_ID', etiqueta: 'Google · ID de cliente OAuth', secreto: false, configurado: false, valor: '' }, { clave: 'IA_API_KEY', etiqueta: 'IA · clave de API (gratuita)', secreto: true, configurado: false, valor: '' }, { clave: 'WHATSAPP_TOKEN', etiqueta: 'WhatsApp · token de acceso', secreto: true, configurado: false, valor: '' }]),
    guardarAjustes: envolver(() => { throw Object.assign(new Error('En la demostración no se guardan integraciones. Ejecuta iniciar.bat / iniciar.sh.'), { status: 400 }); }),
    diagnostico: envolver(() => ({ productos: cat.productos.length, con_imagen: 0, porTienda: [], pruebas: [] })),
    ciclo: envolver(() => ({ tiendas: 3, capturas: 0, descartadas: 0, ofertas: 0 })),
    importar: envolver(() => ({ corriendo: false, log: ['Modo demostración: la importación real solo funciona con el backend (ejecuta iniciar.bat / iniciar.sh).'], resultado: { importados: 0 } })),
    estadoImportacion: envolver(() => ({ corriendo: false, log: ['Modo demostración: la importación real solo funciona con el backend (ejecuta iniciar.bat / iniciar.sh).'], resultado: null })),
  },
};
