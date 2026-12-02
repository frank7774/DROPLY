import { useEffect, useRef, useState } from 'react';
import { api, DEMO } from '../services/api.js';

let cargado;
const cargarGsi = () => (cargado ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = no; document.head.appendChild(s); }));

/** "Continuar con Google". Con GOOGLE_CLIENT_ID real usa Google Identity Services; en la demo simula el acceso. */
export default function BotonGoogle({ onCredential }) {
  const ref = useRef(null); const [cfg, setCfg] = useState(null); const [error, setError] = useState('');
  useEffect(() => { api.config().then(setCfg).catch(() => setCfg({})); }, []);
  useEffect(() => {
    if (DEMO || !cfg?.googleClientId) return;
    cargarGsi().then(() => { window.google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: r => onCredential(r.credential) });
      window.google.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width: ref.current.offsetWidth || 320, logo_alignment: 'center' }); })
      .catch(() => setError('No se pudo cargar Google. Revisa tu conexión.'));
  }, [cfg]); // eslint-disable-line
  if (!cfg) return null;
  if (!DEMO && !cfg.googleClientId) return <p className="text-center text-xs text-mute">Acceso con Google no configurado (define GOOGLE_CLIENT_ID).</p>;
  return DEMO
    ? <button type="button" onClick={() => onCredential('demo-credential-demo-credential')} className="btn-ghost w-full !normal-case !tracking-normal"><svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.4 0 20.1 0 24s1 7.6 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.2 0 11.4-2 15.2-5.6l-7.5-5.8c-2.1 1.4-4.8 2.3-7.7 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z"/></svg>Continuar con Google</button>
    : <div><div ref={ref} className="flex min-h-[44px] justify-center" />{error && <p className="mt-1 text-center text-xs text-bad">{error}</p>}</div>;
}
