import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api, DEMO } from '../services/api.js';
import BotonGoogle from '../components/BotonGoogle.jsx';
import { Logo } from '../components/Logo.jsx';

const Marco = ({ titulo, sub, children }) => (
  <div className="mx-auto grid max-w-md gap-5 pt-4"><div className="text-center"><Logo className="mx-auto mb-3 h-10 w-10 text-brand" /><h1 className="text-3xl font-extrabold tracking-tight">{titulo}</h1><p className="mt-1 text-sm text-mute">{sub}</p></div>
    <div className="card animate-rise p-6">{children}</div></div>
);
const Campo = ({ id, label, ...p }) => <div><label className="label" htmlFor={id}>{label}</label><input id={id} className="input" {...p} /></div>;
const Error = ({ m }) => m ? <p role="alert" className="rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">{m}</p> : null;

export function Login() {
  const { login, entrar } = useAuth(); const nav = useNavigate(); const [consent, setConsent] = useState(false);
  const consentRef = useRef(consent); consentRef.current = consent;
  const conGoogle = async cred => { setErr(''); try { const r = await api.google(cred, consentRef.current); const u = entrar(r); nav(u.rol === 'admin' ? '/admin' : '/alertas'); } catch (x) { setErr(x.message); } };
  const [correo, setCorreo] = useState(DEMO ? 'camila@droply.pe' : ''), [pass, setPass] = useState(DEMO ? 'Droply2026!' : ''), [err, setErr] = useState(''), [ocupado, setOcupado] = useState(false);
  const enviar = async e => { e.preventDefault(); setErr(''); setOcupado(true); try { const u = await login(correo, pass); nav(u.rol === 'admin' ? '/admin' : '/seguimientos'); } catch (x) { setErr(x.message); } finally { setOcupado(false); } };
  return (
    <Marco titulo="Bienvenido de vuelta" sub="Ingresa para seguir productos y recibir alertas.">
      <form onSubmit={enviar} className="space-y-4"><Campo id="correo" label="Correo" type="email" required autoComplete="email" value={correo} onChange={e => setCorreo(e.target.value)} />
        <Campo id="pass" label="Contraseña" type="password" required autoComplete="current-password" value={pass} onChange={e => setPass(e.target.value)} /><Error m={err} />
        <button className="btn-primary w-full" disabled={ocupado}>{ocupado ? 'Ingresando…' : 'Ingresar'}</button></form>
      <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.25em] text-mute"><span className="h-px flex-1 bg-line" />o<span className="h-px flex-1 bg-line" /></div>
      <BotonGoogle onCredential={conGoogle} />
      <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs text-mute"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[rgb(var(--brand))]" checked={consent} onChange={e => setConsent(e.target.checked)} />Si es tu primera vez con Google, acepto el tratamiento de mis datos personales (Ley N.º 29733).</label>
      <div className="mt-4 flex justify-between text-sm text-mute"><Link to="/recuperar" className="hover:text-ink">¿Olvidaste tu contraseña?</Link><Link to="/registro" className="text-brand hover:underline">Crear cuenta</Link></div>
    </Marco>
  );
}
export function Registro() {
  const nav = useNavigate(); const [f, setF] = useState({ nombre: '', correo: '', contrasena: '', telefono: '', consentimiento: false }); const [err, setErr] = useState(''), [ok, setOk] = useState(null);
  const consentRef = useRef(f.consentimiento); consentRef.current = f.consentimiento;
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const enviar = async e => { e.preventDefault(); setErr('');
    if (f.contrasena.length < 8) return setErr('La contraseña debe tener al menos 8 caracteres.');
    if (!f.consentimiento) return setErr('Debes aceptar el tratamiento de tus datos personales (Ley N.º 29733).');
    try { setOk(await api.registro({ ...f, telefono: f.telefono || undefined })); } catch (x) { setErr(x.message); } };
  const { entrar } = useAuth();
  const conGoogle = async cred => { setErr(''); if (!consentRef.current) return setErr('Marca la casilla de consentimiento para continuar con Google.'); try { entrar(await api.google(cred, true)); nav('/alertas'); } catch (x) { setErr(x.message); } };
  if (ok) return <Marco titulo="¡Cuenta creada!" sub="Un paso más"><p className="text-sm">{ok.mensaje}</p>
    {ok.token_verificacion && !DEMO && <Link className="btn-ghost mt-4 w-full" to={`/verificar?token=${ok.token_verificacion}`}>Verificar ahora (solo entorno de desarrollo)</Link>}
    <button className="btn-primary mt-3 w-full" onClick={() => nav('/ingresar')}>Ir a ingresar</button></Marco>;
  return (
    <Marco titulo="Crea tu cuenta" sub="Gratis. Sin tarjeta. Cancelas cuando quieras.">
      <form onSubmit={enviar} className="space-y-4"><Campo id="n" label="Nombre" required value={f.nombre} onChange={set('nombre')} autoComplete="name" /><Campo id="c" label="Correo" type="email" required value={f.correo} onChange={set('correo')} autoComplete="email" />
        <Campo id="p" label="Contraseña (mín. 8)" type="password" required value={f.contrasena} onChange={set('contrasena')} autoComplete="new-password" />
        <div><Campo id="t" label="Teléfono / WhatsApp (opcional)" type="tel" inputMode="tel" placeholder="987 654 321" value={f.telefono} onChange={set('telefono')} autoComplete="tel" /><p className="mt-1 text-xs text-mute">Lo verificarás con un código por WhatsApp para recibir alertas allí.</p></div>
        <label className="flex cursor-pointer items-start gap-2 text-xs text-mute"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[rgb(var(--brand))]" checked={f.consentimiento} onChange={set('consentimiento')} />Acepto el tratamiento de mis datos personales (nombre y correo) para gestionar mi cuenta y enviarme alertas, conforme a la Ley N.º 29733. Puedo acceder, rectificar o eliminar mis datos cuando quiera.</label>
        <Error m={err} /><button className="btn-primary w-full">Crear cuenta</button></form>
      <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.25em] text-mute"><span className="h-px flex-1 bg-line" />o<span className="h-px flex-1 bg-line" /></div>
      <BotonGoogle onCredential={conGoogle} />
      <p className="mt-4 text-center text-sm text-mute">¿Ya tienes cuenta? <Link to="/ingresar" className="text-brand hover:underline">Ingresar</Link></p>
    </Marco>
  );
}
export function Verificar() {
  const [sp] = useSearchParams(); const [estado, setEstado] = useState('cargando'); const { refrescar } = useAuth();
  useEffect(() => { api.verificar(sp.get('token') || '').then(() => { setEstado('ok'); refrescar(); }).catch(() => setEstado('error')); }, []); // eslint-disable-line
  return <Marco titulo={estado === 'ok' ? 'Correo verificado' : estado === 'error' ? 'Enlace no válido' : 'Verificando…'} sub={estado === 'ok' ? 'Ya puedes seguir productos y recibir alertas.' : ''}><Link to="/ingresar" className="btn-primary w-full">Ir a ingresar</Link></Marco>;
}
export function Recuperar() {
  const [sp] = useSearchParams(); const token = sp.get('token'); const [v, setV] = useState(''), [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const enviar = async e => { e.preventDefault(); setErr(''); try { const r = token ? await api.restablecer(token, v) : await api.recuperar(v); setMsg(r.mensaje); } catch (x) { setErr(x.message); } };
  return (
    <Marco titulo={token ? 'Nueva contraseña' : 'Recupera tu acceso'} sub={token ? 'Elige una contraseña de al menos 8 caracteres.' : 'Te enviaremos un enlace para restablecerla.'}>
      <form onSubmit={enviar} className="space-y-4"><Campo id="v" label={token ? 'Nueva contraseña' : 'Correo'} type={token ? 'password' : 'email'} required minLength={token ? 8 : undefined} value={v} onChange={e => setV(e.target.value)} />
        <Error m={err} />{msg && <p className="rounded-lg bg-brand/10 px-3 py-2 text-sm text-brand">{msg}</p>}<button className="btn-primary w-full">{token ? 'Guardar contraseña' : 'Enviar enlace'}</button></form>
    </Marco>
  );
}
