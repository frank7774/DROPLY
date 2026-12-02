import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { Logo } from './ui.jsx';
import heroVideo from '../assets/hero.mp4';
import ctaVideo from '../assets/cta.mp4';
import liquidVideo from '../assets/liquid.mp4';
const VIDEOS = { hero: heroVideo, cta: ctaVideo, liquid: liquidVideo };

const EASE = [0.2, 0.7, 0.2, 1];

export function Reveal({ children, delay = 0, y = 28, as = 'div', className = '' }) {
  const M = motion[as]; const reduced = useReducedMotion();
  return <M className={className} initial={reduced ? false : { opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-8% 0px' }} transition={{ duration: 0.85, delay, ease: EASE }}>{children}</M>;
}
/** Titular por palabras con máscara. Las palabras entre *asteriscos* van en cursiva display con color de marca. */
export function SplitWords({ text, className = '', delay = 0, as = 'h1', stagger = 0.07, inView = false }) {
  const M = motion[as]; const reduced = useReducedMotion();
  return (
    <M className={className} aria-label={text.replace(/\*/g, '')}>
      {text.split(' ').map((w, i) => {
        const enf = w.startsWith('*'); const limpia = w.replace(/\*/g, '');
        return (
          <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] align-bottom">
            <motion.span className={`inline-block ${enf ? 'serif italic text-brand font-normal' : ''}`} initial={reduced ? false : { y: '115%', rotate: 4 }} {...(inView ? { whileInView: { y: 0, rotate: 0 }, viewport: { once: true, margin: '-10% 0px' } } : { animate: { y: 0, rotate: 0 } })} transition={{ duration: 1, delay: delay + i * stagger, ease: EASE }}>{limpia}</motion.span>
            {i < text.split(' ').length - 1 && '\u00A0'}
          </span>
        );
      })}
    </M>
  );
}
export function CountUp({ to, format = n => Math.round(n).toLocaleString('es-PE'), duration = 1.6, className = '' }) {
  const ref = useRef(null); const visto = useInView(ref, { once: true, margin: '-10% 0px' }); const reduced = useReducedMotion();
  const [v, setV] = useState(reduced ? to : 0);
  useEffect(() => { if (!visto || reduced || to == null) return; const c = animate(0, to, { duration, ease: EASE, onUpdate: setV }); return () => c.stop(); }, [visto, to]); // eslint-disable-line
  return <span ref={ref} className={`tabular-nums ${className}`}>{to == null ? '—' : format(reduced ? to : v)}</span>;
}
export function Tilt({ children, className = '', max = 7 }) {
  const rx = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 }), ry = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });
  const [pos, setPos] = useState(null);
  const mover = e => { const r = e.currentTarget.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height; ry.set((px - 0.5) * max * 2); rx.set(-(py - 0.5) * max * 2); setPos([px * 100, py * 100]); };
  const salir = () => { rx.set(0); ry.set(0); setPos(null); };
  return (
    <motion.div className={`relative ${className}`} style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }} onMouseMove={mover} onMouseLeave={salir}>
      {children}
      <div className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300" style={{ opacity: pos ? 1 : 0, background: pos ? `radial-gradient(240px circle at ${pos[0]}% ${pos[1]}%, rgba(255,255,255,.18), transparent 60%)` : 'none' }} />
    </motion.div>
  );
}
/** Envuelve un botón: se atrae suavemente hacia el cursor. */
export function Magnetic({ children, fuerza = 0.35, className = '' }) {
  const x = useSpring(useMotionValue(0), { stiffness: 200, damping: 15 }), y = useSpring(useMotionValue(0), { stiffness: 200, damping: 15 });
  const mover = e => { const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - (r.left + r.width / 2)) * fuerza); y.set((e.clientY - (r.top + r.height / 2)) * fuerza); };
  return <motion.div className={`inline-block ${className}`} style={{ x, y }} onMouseMove={mover} onMouseLeave={() => { x.set(0); y.set(0); }}>{children}</motion.div>;
}
export function VideoBg({ className = '', style, src = 'hero' }) {
  const ref = useRef(null); const reduced = useReducedMotion();
  useEffect(() => { if (reduced) ref.current?.pause(); }, [reduced]);
  return <video ref={ref} className={`absolute inset-0 h-full w-full object-cover ${className}`} style={style} src={VIDEOS[src]} autoPlay={!reduced} muted loop playsInline preload="auto" aria-hidden="true" />;
}
export function Marquee({ items, className = '' }) {
  const fila = [...items, ...items];
  return (
    <div className={`overflow-hidden mask-fade-x ${className}`} aria-hidden="true">
      <div className="flex w-max animate-marquee gap-10 whitespace-nowrap">
        {fila.map((t, i) => <span key={i} className={`display text-5xl sm:text-7xl ${i % 2 ? 'text-stroke-brand' : 'text-ink'} flex items-center gap-10`}>{t}<span className="text-brand">✦</span></span>)}
      </div>
    </div>
  );
}
export function Cursor() {
  const x = useSpring(useMotionValue(-100), { stiffness: 500, damping: 40, mass: 0.4 }), y = useSpring(useMotionValue(-100), { stiffness: 500, damping: 40, mass: 0.4 });
  const [activo, setActivo] = useState(false), [on, setOn] = useState(false);
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    setOn(true); document.documentElement.classList.add('has-cursor');
    const mv = e => { x.set(e.clientX); y.set(e.clientY); setActivo(!!e.target.closest?.('a, button, input, select, label, [role=tab]')); };
    window.addEventListener('mousemove', mv); return () => { window.removeEventListener('mousemove', mv); document.documentElement.classList.remove('has-cursor'); };
  }, []); // eslint-disable-line
  if (!on) return null;
  return <motion.div aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[95] rounded-full border border-white mix-blend-difference" style={{ x, y, translateX: '-50%', translateY: '-50%' }}
    animate={{ width: activo ? 56 : 14, height: activo ? 56 : 14, backgroundColor: activo ? 'rgba(255,255,255,.15)' : 'rgba(255,255,255,1)' }} transition={{ duration: 0.25 }} />;
}
export function Preloader() {
  const reduced = useReducedMotion(); const [fin, setFin] = useState(!!reduced); const [n, setN] = useState(0);
  useEffect(() => { if (reduced) return; const c = animate(0, 100, { duration: 1.7, ease: 'easeInOut', onUpdate: v => setN(Math.round(v)), onComplete: () => setTimeout(() => setFin(true), 250) }); return () => c.stop(); }, [reduced]);
  return (
    <AnimatePresence>
      {!fin && (
        <motion.div key="pre" className="dark-sec fixed inset-0 z-[100] grid place-items-center" exit={{ y: '-100%' }} transition={{ duration: 0.95, ease: [0.76, 0, 0.24, 1] }}>
          <div className="flex flex-col items-center gap-8">
            <motion.div initial={{ letterSpacing: '0.9em', opacity: 0 }} animate={{ letterSpacing: '0.42em', opacity: 1 }} transition={{ duration: 1.5, ease: EASE }} className="display pl-[0.42em] text-4xl uppercase text-brand sm:text-5xl">Droply</motion.div>
            <div className="h-px w-56 overflow-hidden bg-line"><div className="h-full bg-brand" style={{ width: `${n}%` }} /></div>
            <div className="eyebrow tabular-nums text-mute">{String(n).padStart(3, '0')}</div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
