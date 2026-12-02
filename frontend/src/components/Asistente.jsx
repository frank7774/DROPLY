import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { sol } from '../services/format.js';

const SUGERENCIAS = ['¿Cuáles son las mejores ofertas hoy?', '¿Qué es un descuento aparente?', 'Zapatillas Nike', 'Refrigeradora'];
export default function Asistente() {
  const [abierto, setAbierto] = useState(false), [texto, setTexto] = useState(''), [cargando, setCargando] = useState(false), [modo, setModo] = useState(null);
  const [msgs, setMsgs] = useState([{ rol: 'asistente', texto: '¡Hola! Soy el asistente de Droply. Te ayudo a encontrar ofertas reales y a resolver tus dudas.', productos: [] }]);
  const fin = useRef(null);
  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, abierto]);
  const enviar = async t => {
    const mensaje = (t ?? texto).trim(); if (!mensaje || cargando) return; setTexto(''); setCargando(true);
    const historial = msgs.slice(-6).map(m => ({ rol: m.rol, texto: m.texto })); setMsgs(m => [...m, { rol: 'usuario', texto: mensaje }]);
    try { const r = await api.asistente(mensaje, historial); setModo(r.modo); setMsgs(m => [...m, { rol: 'asistente', texto: r.respuesta, productos: r.productos?.slice(0, 3) ?? [] }]); }
    catch (e) { setMsgs(m => [...m, { rol: 'asistente', texto: e.message || 'No pude responder ahora. Inténtalo de nuevo.', productos: [] }]); }
    finally { setCargando(false); }
  };
  return (
    <>
      <button onClick={() => setAbierto(a => !a)} aria-label={abierto ? 'Cerrar asistente' : 'Abrir asistente de Droply'} aria-expanded={abierto}
        className="fixed bottom-20 right-4 z-[60] grid h-14 w-14 place-items-center bg-ink text-bg shadow-2xl transition hover:bg-brand md:bottom-6 md:right-6">
        {abierto ? <span className="text-xl">×</span> : <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-5.4A8 8 0 1 1 21 12z" /><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" strokeWidth="2.4" /></svg>}
      </button>
      <AnimatePresence>
        {abierto && (
          <motion.section initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.3 }} aria-label="Asistente de Droply"
            className="fixed bottom-36 right-4 z-[60] flex h-[min(560px,70vh)] w-[min(380px,calc(100vw-2rem))] flex-col border border-ink bg-bg shadow-2xl md:bottom-24 md:right-6">
            <header className="dark-sec flex items-center justify-between px-4 py-3"><div><div className="display text-lg uppercase tracking-[0.25em]">Droply</div><div className="eyebrow text-brand">Asistente {modo === 'ia' ? '· IA' : ''}</div></div>
              <span className="eyebrow text-mute">En línea</span></header>
            <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
              {msgs.map((m, i) => (
                <div key={i} className={`flex ${m.rol === 'usuario' ? 'justify-end' : ''}`}>
                  <div className={`max-w-[88%] whitespace-pre-line px-3.5 py-2.5 text-sm leading-relaxed ${m.rol === 'usuario' ? 'bg-ink text-bg' : 'border border-line bg-panel'}`}>
                    {m.texto}
                    {m.productos?.length > 0 && <div className="mt-2 space-y-1.5">{m.productos.map(p => (
                      <Link key={p.id} to={`/producto/${p.id}`} onClick={() => setAbierto(false)} className="block border border-line bg-bg px-2.5 py-2 text-xs transition hover:border-ink">
                        <div className="line-clamp-1 font-medium">{p.nombre}</div><div className="mt-0.5 flex items-baseline gap-2"><b className="display text-base">{sol(p.precio)}</b>{p.antes && <s className="text-mute">{sol(p.antes)}</s>}{p.descuento > 0 && <span className="text-brand">−{p.descuento}%</span>}<span className="ml-auto text-mute">{p.tienda}</span></div></Link>))}</div>}
                  </div>
                </div>
              ))}
              {cargando && <div className="flex gap-1 px-1 text-mute" aria-label="Escribiendo">{[0, 1, 2].map(k => <motion.span key={k} className="h-1.5 w-1.5 rounded-full bg-mute" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ repeat: Infinity, duration: 1, delay: k * 0.2 }} />)}</div>}
              {msgs.length === 1 && <div className="flex flex-wrap gap-2 pt-1">{SUGERENCIAS.map(s => <button key={s} onClick={() => enviar(s)} className="chip !px-3 !py-1.5 !normal-case !tracking-normal">{s}</button>)}</div>}
              <div ref={fin} />
            </div>
            <form onSubmit={e => { e.preventDefault(); enviar(); }} className="flex border-t border-line">
              <input value={texto} onChange={e => setTexto(e.target.value)} maxLength={500} placeholder="Escribe tu duda…" aria-label="Mensaje" className="w-full bg-transparent px-4 py-3.5 text-sm outline-none placeholder:text-mute" />
              <button className="eyebrow px-4 text-brand disabled:opacity-40" disabled={cargando || !texto.trim()}>Enviar</button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
