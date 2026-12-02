import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, DEMO } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';

/** Acceso rápido con Google (One Tap): aparece solo, a un clic. Si es la primera vez pide el consentimiento (Ley N.º 29733). */
export default function GoogleOneTap() {
  const { usuario, cargando, entrar } = useAuth(); const nav = useNavigate(); const toast = useToast();
  const [cfg, setCfg] = useState(null), [pendiente, setPendiente] = useState(null), [ok, setOk] = useState(false);
  useEffect(() => { if (!DEMO) api.config().then(setCfg).catch(() => {}); }, []);
  const intentar = async (cred, consentimiento) => {
    try { const r = await api.google(cred, consentimiento); const u = entrar(r); setPendiente(null); toast(`Hola, ${u.nombre.split(' ')[0]} 👋`); nav(u.rol === 'admin' ? '/admin' : '/alertas'); }
    catch (e) { if (e.status === 400 && /consentimiento|aceptar/i.test(e.message)) setPendiente(cred); else toast(e.message, 'error'); }
  };
  useEffect(() => {
    if (cargando || usuario || !cfg?.googleClientId) return;
    let cancelado = false;
    const iniciar = () => { if (cancelado || !window.google?.accounts?.id) return; window.google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: r => intentar(r.credential, false), auto_select: true, cancel_on_tap_outside: false, itp_support: true }); window.google.accounts.id.prompt(); };
    if (window.google?.accounts?.id) iniciar(); else { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = iniciar; document.head.appendChild(s); }
    return () => { cancelado = true; window.google?.accounts?.id?.cancel?.(); };
  }, [cfg, usuario, cargando]); // eslint-disable-line
  if (!pendiente) return null;
  return (
    <div className="fixed inset-0 z-[110] grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Consentimiento">
      <div className="card w-full max-w-md space-y-4 p-6">
        <div className="eyebrow text-brand">Primera vez con Google</div>
        <h2 className="display text-2xl">Un último paso</h2>
        <label className="flex cursor-pointer items-start gap-3 text-sm text-mute"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[rgb(var(--brand))]" checked={ok} onChange={e => setOk(e.target.checked)} />Acepto el tratamiento de mis datos personales (nombre y correo) para gestionar mi cuenta y enviarme alertas, conforme a la Ley N.º 29733. Puedo acceder, rectificar o eliminar mis datos cuando quiera.</label>
        <div className="flex gap-2"><button className="btn-primary flex-1" disabled={!ok} onClick={() => intentar(pendiente, true)}>Continuar</button><button className="btn-ghost" onClick={() => setPendiente(null)}>Cancelar</button></div>
      </div>
    </div>
  );
}
