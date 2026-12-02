import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { hace, porConfirmar, sol, EMOJI } from '../services/format.js';
import { CountUp, Tilt } from './fx.jsx';
import ProductArt from './ProductArt.jsx';
export { Logo } from './Logo.jsx';

const TIPOS = {
  liquidacion_real: { texto: 'Liquidación real', cls: 'border-brand text-brand', punto: 'bg-brand' },
  posible_error_precio: { texto: 'Posible error de precio', cls: 'border-warn text-warn', punto: 'bg-warn', pulso: true },
  descuento_aparente: { texto: 'Descuento aparente', cls: 'border-bad text-bad', punto: 'bg-bad' },
  anunciado: { texto: 'Descuento anunciado · en observación', cls: 'border-mute text-mute', punto: 'bg-mute' },
};
export function EtiquetaOferta({ tipo }) {
  const t = TIPOS[tipo]; if (!t) return null;
  return (
    <span className={`inline-flex items-center gap-2 border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] ${t.cls}`}>
      <span className="relative flex h-1.5 w-1.5"><span className={`absolute inline-flex h-full w-full rounded-full ${t.punto} ${t.pulso ? 'animate-ping2' : 'hidden'}`} /><span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${t.punto}`} /></span>
      {t.texto}
    </span>
  );
}
export function Puntaje({ valor, size = 44 }) {
  if (valor == null) return null;
  const r = 17, c = 2 * Math.PI * r, color = valor >= 70 ? 'rgb(var(--brand))' : valor >= 40 ? 'rgb(var(--warn))' : 'rgb(var(--bad))';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={`Puntaje de oferta: ${valor}/100`}>
      <svg viewBox="0 0 44 44" className="-rotate-90"><circle cx="22" cy="22" r={r} fill="none" stroke="rgb(var(--line))" strokeWidth="4" />
        <circle cx="22" cy="22" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - valor / 100)} style={{ transition: 'stroke-dashoffset .8s ease' }} /></svg>
      <span className="absolute inset-0 grid place-items-center text-[13px] font-bold tabular-nums">{valor}</span>
    </div>
  );
}
const TONOS = { tecnologia: ['#dde1e3', '#b7bfc5'], moda: ['#ecdfd6', '#d1b7a7'], hogar: ['#e0e4dc', '#b8c3b4'], deportes: ['#e4e7e0', '#a8b4a6'], supermercado: ['#ece4d1', '#d2c29a'], belleza: ['#f0dfe2', '#d8b4bc'], herramientas: ['#e3e0d9', '#bcb6a7'], juguetes: ['#e7e1eb', '#c2b6ce'], otras: ['#e9e5dd', '#c8c0b0'] };
const GLOW = { tecnologia: '#3b5a6b', moda: '#7a4a3a', hogar: '#3f6b52', deportes: '#0b4a37', supermercado: '#8a7a3d', belleza: '#7a3d4f', herramientas: '#6b6150', juguetes: '#5a4a7a', otras: '#4a4a4a' };
export const colorCategoria = c => GLOW[c] || GLOW.otras;
/** Foto real del producto (CDN de la tienda). Si no hay o falla, muestra una ilustración sobria por categoría. */
export function ProductImage({ src, directa, categoria, alt = '', className = '' }) {
  const fuentes = [src, directa].filter((x, k, a) => x && a.indexOf(x) === k); // 1) nuestro servidor  2) URL de la tienda  3) ilustración
  const [paso, setPaso] = useState(0);
  useEffect(() => setPaso(0), [src, directa]);
  if (paso >= fuentes.length) {
    const [a, b] = TONOS[categoria] || TONOS.otras;
    return <div className={`relative grid place-items-center overflow-hidden ${className}`} style={{ background: `radial-gradient(circle at 30% 20%, ${a}, ${b})` }} role="img" aria-label={alt}>
      <ProductArt nombre={alt} className="relative h-[74%] w-[74%] drop-shadow-xl" /></div>;
  }
  return <div className={`grid place-items-center overflow-hidden bg-white ${className}`}><img key={fuentes[paso]} src={fuentes[paso]} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setPaso(x => x + 1)} className="h-full w-full object-contain p-4" /></div>;
}
export function TarjetaProducto({ p, i = 0 }) {
  const aparente = p.oferta_tipo === 'descuento_aparente';
  const desc = Math.round(p.descuento_pct ?? p.descuento_anunciado_pct ?? 0);
  const antes = p.mediana_30d || p.precio_lista;
  const tipo = p.oferta_tipo || (p.descuento_anunciado_pct ? 'anunciado' : null);
  return (
    <Tilt className="h-full" max={3}><Link to={`/producto/${p.id}`} style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }} className="group animate-rise flex h-full flex-col">
      <div className="relative overflow-hidden">
        <ProductImage src={p.imagen_url} directa={p.imagen_directa} categoria={p.categoria_slug} alt={p.nombre} className="aspect-[4/5] w-full transition duration-[900ms] ease-out group-hover:scale-[1.04]" />
        {desc > 0 && <div className={`absolute left-0 top-4 px-3 py-1.5 text-[11px] font-medium tracking-[0.18em] ${aparente ? 'bg-bad text-white' : 'bg-ink text-bg'}`}>−{desc}%</div>}
        {p.puntaje != null && <div className="absolute right-3 top-3 rounded-full bg-bg/90 p-0.5 backdrop-blur"><Puntaje valor={p.puntaje} size={36} /></div>}
      </div>
      <div className="flex flex-1 flex-col border-b border-line pb-5 pt-4">
        <div className="eyebrow text-mute">{p.marca || p.categoria} · {p.tienda}</div>
        <h3 className="mt-1.5 line-clamp-2 text-[15px] font-normal leading-snug">{p.nombre}</h3>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="display text-[1.7rem] leading-none"><CountUp to={p.precio_actual} format={sol} /></span>
          {antes && <s className="text-sm text-mute">{sol(antes)}</s>}
          {desc > 0 && <span className={`text-sm font-medium tracking-wide ${aparente ? 'text-bad' : 'text-brand'}`}>−{desc}%</span>}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><EtiquetaOferta tipo={tipo} />
          <span className={`text-[11px] ${porConfirmar(p.verificada_en) ? 'text-warn' : 'text-mute'}`}>{porConfirmar(p.verificada_en) ? 'Por confirmar · ' : 'Verificada '}{hace(p.verificada_en)}</span></div>
      </div>
    </Link></Tilt>
  );
}
export const Cargando = ({ n = 6 }) => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: n }).map((_, i) => <div key={i} className="aspect-[4/5] animate-pulse bg-panel2" />)}</div>
);
export const Vacio = ({ titulo, texto, children }) => (
  <div className="card grid place-items-center gap-2 px-6 py-14 text-center"><div className="text-4xl">🔎</div><h3 className="text-lg font-semibold">{titulo}</h3><p className="max-w-md text-sm text-mute">{texto}</p>{children}</div>
);
