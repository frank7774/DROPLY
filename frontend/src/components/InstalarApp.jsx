import { useEffect, useState } from 'react';

const esStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

const esIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Botón y guía de instalación PWA para móvil (Android/iOS), tablet, laptop y PC. */
export default function InstalarApp({ className = '' }) {
  const [evento, setEvento] = useState(null);
  const [instalada, setInstalada] = useState(esStandalone);
  const [guiaIos, setGuiaIos] = useState(false);

  useEffect(() => {
    const onPrompt = e => { e.preventDefault(); setEvento(e); };
    const onInstalled = () => { setInstalada(true); setEvento(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (instalada) return null;
  const ios = esIOS();
  if (!evento && !ios) return null;

  const instalar = async () => {
    if (evento) {
      await evento.prompt();
      const { outcome } = await evento.userChoice.catch(() => ({ outcome: 'dismissed' }));
      if (outcome === 'accepted') setEvento(null);
      return;
    }
    if (ios) setGuiaIos(v => !v);
  };

  return (
    <div className="relative">
      <button type="button" onClick={instalar} className={`btn-ghost !py-2 gap-1.5 ${className}`} title="Instalar Droply en tu dispositivo">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
        <span className="hidden sm:inline">Instalar app</span>
        <span className="sm:hidden">Instalar</span>
      </button>
      {guiaIos && (
        <div role="dialog" aria-label="Instalar en iPhone o iPad" className="card absolute right-0 top-12 z-50 w-72 p-4 text-xs leading-relaxed shadow-2xl">
          <div className="mb-1 flex items-center justify-between font-semibold text-ink">
            <span>Instalar en iPhone / iPad</span>
            <button type="button" onClick={() => setGuiaIos(false)} className="text-mute hover:text-ink" aria-label="Cerrar">×</button>
          </div>
          <p className="text-mute">En Safari, pulsa el botón <b>Compartir</b> (cuadro con flecha hacia arriba) y selecciona <b>“Añadir a pantalla de inicio”</b>.</p>
        </div>
      )}
    </div>
  );
}
