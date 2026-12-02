import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { api } from '../services/api.js';
import { TarjetaProducto, Cargando, Vacio, EtiquetaOferta, ProductImage, colorCategoria } from '../components/ui.jsx';
import { Reveal, SplitWords, CountUp, VideoBg, Marquee, Magnetic } from '../components/fx.jsx';
import PriceScene from '../components/PriceScene.jsx';
import { sol } from '../services/format.js';

const TABS = [['', 'Todas'], ['liquidacion_real', 'Liquidaciones reales'], ['posible_error_precio', 'Posibles errores'], ['descuento_aparente', 'Descuentos aparentes']];
const CAPITULOS = [
  ['I', 'Observamos', 'Las tiendas del Perú, a todas horas. Cada precio queda guardado con su fecha: un historial que ninguna tienda te muestra.'],
  ['II', 'Comparamos', 'Calculamos la mediana de los últimos 30 días. Es el precio habitual del producto, sin trucos de campaña.'],
  ['III', 'Distinguimos', 'Si el precio cae al menos 15 % bajo su mediana, es una liquidación real. Si antes lo inflaron, es un descuento aparente.'],
  ['IV', 'Verificamos y avisamos', 'Las caídas de más de 60 % se confirman con una segunda captura de precio y stock. Recién entonces te avisamos por Telegram o correo.'],
];
const pct = p => Math.round(p.descuento_pct ?? p.descuento_anunciado_pct ?? 0);
const antes = p => p.mediana_30d || p.precio_lista;

function Capitulo({ progreso, a, b, n, t, d, primero, ultimo }) {
  const opacity = useTransform(progreso, [a, a + 0.05, b - 0.05, b], [primero ? 1 : 0, 1, 1, ultimo ? 1 : 0]);
  const y = useTransform(progreso, [a, a + 0.05, b - 0.05, b], [primero ? 0 : 36, 0, 0, ultimo ? 0 : -36]);
  return (
    <motion.div style={{ opacity, y }} className="absolute inset-x-0 top-0">
      <div className="display text-7xl text-brand/80 sm:text-8xl">{n}</div>
      <h3 className="display mt-2 text-4xl leading-none sm:text-5xl">{t}</h3>
      <p className="mt-4 max-w-sm leading-relaxed text-mute">{d}</p>
    </motion.div>
  );
}
function Escena() {
  const ref = useRef(null); const reducido = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const estatico = useMotionValue(1); const prog = reducido ? estatico : scrollYProgress;
  const avisoO = useTransform(prog, [0.86, 0.93], [0, 1]), avisoY = useTransform(prog, [0.86, 0.93], [30, 0]);
  const barra = useTransform(prog, [0, 1], ['0%', '100%']);
  if (reducido) return (
    <section className="dark-sec"><div className="mx-auto max-w-6xl space-y-6 px-5 py-20"><h2 className="display text-5xl">Cómo funciona</h2>
      <div className="grid gap-6 lg:grid-cols-2"><div className="card h-80 p-2"><PriceScene progress={estatico} /></div><ol className="space-y-5">{CAPITULOS.map(([n, t, d]) => <li key={n}><b className="display text-2xl text-brand">{n} · {t}</b><p className="text-mute">{d}</p></li>)}</ol></div></div></section>
  );
  return (
    <section ref={ref} className="dark-sec relative h-[420vh]" aria-label="Cómo funciona Droply">
      <div className="sticky top-0 flex h-screen items-center overflow-hidden">
        <div className="absolute inset-0 opacity-40"><VideoBg src="liquid" /></div><div className="absolute inset-0 bg-gradient-to-b from-bg via-bg/40 to-bg" />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-8 px-5 lg:grid-cols-[360px_1fr]">
          <div className="relative order-2 h-64 lg:order-1 lg:h-96">
            <div className="eyebrow absolute -top-8 text-brand">Cómo funciona</div>
            {CAPITULOS.map(([n, t, d], i) => <Capitulo key={n} progreso={prog} a={i * 0.25} b={(i + 1) * 0.25} n={n} t={t} d={d} primero={i === 0} ultimo={i === 3} />)}
          </div>
          <div className="relative order-1 lg:order-2">
            <div className="relative h-[46vh] min-h-[300px] overflow-hidden border border-line bg-panel/80 p-2 backdrop-blur lg:h-[56vh]">
              <div className="eyebrow absolute left-5 top-4 z-10 flex items-center gap-2 text-mute"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />Laptop IdeaPad 15" · Ripley</div>
              <PriceScene progress={prog} />
            </div>
            <motion.div style={{ opacity: avisoO, y: avisoY }} className="absolute -bottom-5 right-3 z-10 w-[280px] border border-brand/60 bg-panel p-4 sm:right-8">
              <div className="eyebrow mb-1 text-mute">Telegram · ahora</div>
              <div className="text-sm font-medium">Liquidación real</div><div className="text-sm text-mute">Laptop IdeaPad 15" · {sol(1583)} <b className="text-brand">−28 %</b></div>
            </motion.div>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-6 mx-auto h-px w-40 overflow-hidden bg-line"><motion.div className="h-full bg-brand" style={{ width: barra }} /></div>
      </div>
    </section>
  );
}

/** Recorrido a pantalla completa por las mayores rebajas: cada paso del scroll (o flecha del teclado) avanza un producto. */
function Pasarela({ productos }) {
  const ref = useRef(null); const reducido = useReducedMotion(); const [i, setI] = useState(0);
  const n = productos.length;
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  useMotionValueEvent(scrollYProgress, 'change', v => setI(Math.min(n - 1, Math.max(0, Math.floor(v * n * 0.999)))));
  const ir = k => { const el = ref.current; if (!el) return; const top = el.getBoundingClientRect().top + window.scrollY; window.scrollTo({ top: top + ((k + 0.5) / n) * (el.offsetHeight - window.innerHeight), behavior: 'smooth' }); };
  useEffect(() => {
    const tecla = e => { const r = ref.current?.getBoundingClientRect(); if (!r || r.top > 80 || r.bottom < window.innerHeight - 80) return;
      if (['ArrowDown', 'ArrowRight'].includes(e.key) && i < n - 1) { e.preventDefault(); ir(i + 1); } if (['ArrowUp', 'ArrowLeft'].includes(e.key) && i > 0) { e.preventDefault(); ir(i - 1); } };
    window.addEventListener('keydown', tecla); return () => window.removeEventListener('keydown', tecla);
  }); // eslint-disable-line
  if (!n) return null;
  if (reducido) return <section className="mx-auto max-w-6xl px-5 py-20"><h2 className="display text-4xl">Mayores rebajas</h2><div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{productos.map(p => <TarjetaProducto key={p.id} p={p} />)}</div></section>;
  const p = productos[i]; const color = colorCategoria(p.categoria_slug);
  return (
    <section ref={ref} style={{ height: `${n * 90 + 100}vh` }} className="dark-sec relative" aria-label="Mayores rebajas, una por una">
      <div className="sticky top-0 h-screen overflow-hidden">
        <div className="absolute inset-0 opacity-60"><VideoBg src="liquid" /></div>
        <motion.div className="absolute inset-0" animate={{ background: `radial-gradient(70rem 40rem at 62% 50%, ${color}99, transparent 65%)` }} transition={{ duration: 0.9 }} />
        <AnimatePresence mode="wait"><motion.div key={`w${p.id}`} initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -60 }} transition={{ duration: 0.55 }}
          className="display text-stroke-brand pointer-events-none absolute inset-x-0 top-[14%] select-none text-center text-[clamp(7rem,26vw,28rem)] uppercase leading-none" aria-hidden="true">{(p.marca || p.tienda).slice(0, 9)}</motion.div></AnimatePresence>
        <div className="relative mx-auto grid h-full max-w-6xl items-center gap-6 px-5 pt-20 lg:grid-cols-[1fr_1.1fr]">
          <div className="order-2 lg:order-1">
            <div className="mb-4 flex items-center gap-4"><span className="display text-4xl text-brand tabular-nums">{String(i + 1).padStart(2, '0')}</span><span className="eyebrow text-mute">/ {String(n).padStart(2, '0')} · {p.tienda}</span></div>
            <AnimatePresence mode="wait"><motion.div key={`t${p.id}`} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.5 }}>
              <h3 className="display text-4xl leading-[1] sm:text-6xl">{p.nombre}</h3>
              <div className="mt-6 flex flex-wrap items-baseline gap-x-5 gap-y-2"><span className="display text-5xl text-brand sm:text-6xl">{sol(p.precio_actual)}</span>
                {antes(p) && <s className="text-lg text-mute">{sol(antes(p))}</s>}<span className="display text-3xl">−{pct(p)}%</span></div>
              <div className="mt-4"><EtiquetaOferta tipo={p.oferta_tipo || 'anunciado'} /></div>
              <div className="mt-8 flex flex-wrap gap-3"><Link to={`/producto/${p.id}`} className="btn-primary !bg-brand !text-bg hover:!bg-ink hover:!text-brand">Ver historial de precio</Link><a href={p.url} target="_blank" rel="noopener noreferrer sponsored" className="btn-ghost">Ir a la tienda ↗</a></div>
            </motion.div></AnimatePresence>
          </div>
          <div className="order-1 grid place-items-center lg:order-2">
            <AnimatePresence mode="wait"><motion.div key={`i${p.id}`} initial={{ opacity: 0, scale: 0.86, y: 40, filter: 'blur(14px)' }} animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 1.08, y: -30, filter: 'blur(14px)' }} transition={{ duration: 0.65, ease: [0.2, 0.7, 0.2, 1] }}
              className="relative w-[min(66vw,400px)] lg:w-[min(32vw,480px)]"><div className="absolute -inset-px border border-brand/50" style={{ transform: 'translate(14px,14px)' }} />
              <ProductImage src={p.imagen_url} directa={p.imagen_directa} categoria={p.categoria_slug} alt={p.nombre} className="relative aspect-[4/5] w-full shadow-2xl" />
              <div className="absolute left-0 top-5 bg-brand px-4 py-2 text-xs font-medium tracking-[0.2em] text-bg">−{pct(p)}%</div></motion.div></AnimatePresence>
          </div>
        </div>
        <div className="absolute right-5 top-1/2 hidden -translate-y-1/2 flex-col gap-3 md:flex" role="tablist" aria-label="Productos">
          {productos.map((q, k) => <button key={q.id} role="tab" aria-selected={k === i} aria-label={`Ir al producto ${k + 1}: ${q.nombre}`} onClick={() => ir(k)} className={`w-px transition-all ${k === i ? 'h-10 bg-brand' : 'h-5 bg-line hover:bg-mute'}`} />)}
        </div>
        <div className="eyebrow absolute inset-x-0 bottom-5 text-center text-mute">Desliza o usa las flechas</div>
      </div>
    </section>
  );
}

/** Galería horizontal: el scroll vertical desplaza las fotos de lado, con paralaje interno en cada imagen. */
function Galeria({ productos }) {
  const ref = useRef(null), pista = useRef(null); const reducido = useReducedMotion(); const [recorrido, setRecorrido] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  useLayoutEffect(() => { const m = () => pista.current && setRecorrido(Math.max(0, pista.current.scrollWidth - window.innerWidth + 64)); m(); window.addEventListener('resize', m); return () => window.removeEventListener('resize', m); }, [productos]);
  const x = useTransform(scrollYProgress, [0, 1], [0, -recorrido]), par = useTransform(scrollYProgress, [0, 1], [-40, 40]), titulo = useTransform(scrollYProgress, [0, 1], [0, -recorrido * 0.35]);
  if (!productos.length || reducido) return null;
  return (
    <section ref={ref} style={{ height: `${Math.max(220, productos.length * 38)}vh` }} className="relative" aria-label="Galería de rebajas">
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        <motion.div style={{ x: titulo }} className="display text-stroke pointer-events-none absolute left-8 top-[10%] select-none whitespace-nowrap text-[clamp(6rem,16vw,15rem)] uppercase leading-none" aria-hidden="true">Colección de rebajas</motion.div>
        <motion.div ref={pista} style={{ x }} className="relative flex w-max items-center gap-8 px-8 pt-24">
          {productos.map((p, k) => (
            <Link key={p.id} to={`/producto/${p.id}`} className={`group relative block w-[min(78vw,330px)] shrink-0 ${k % 2 ? 'mt-14' : '-mt-6'}`}>
              <motion.div initial={{ clipPath: 'inset(0 0 100% 0)' }} whileInView={{ clipPath: 'inset(0 0 0% 0)' }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 1, ease: [0.2, 0.7, 0.2, 1] }} className="overflow-hidden">
                <motion.div style={{ x: par, scale: 1.14 }}><ProductImage src={p.imagen_url} directa={p.imagen_directa} categoria={p.categoria_slug} alt={p.nombre} className="aspect-[4/5] w-full" /></motion.div>
                <div className="absolute left-0 top-4 bg-ink px-3 py-1.5 text-[11px] font-medium tracking-[0.18em] text-bg">−{pct(p)}%</div>
              </motion.div>
              <div className="mt-4"><div className="eyebrow text-mute">{p.marca || p.categoria} · {p.tienda}</div><div className="mt-1 line-clamp-1 text-[15px]">{p.nombre}</div>
                <div className="mt-1 flex items-baseline gap-3"><span className="display text-2xl">{sol(p.precio_actual)}</span>{antes(p) && <s className="text-sm text-mute">{sol(antes(p))}</s>}<span className="text-sm tracking-wide text-bad">−{pct(p)}%</span></div></div>
            </Link>
          ))}
          <div className="grid h-[60vh] w-[40vw] shrink-0 place-items-center"><Link to="/buscar?con_descuento=true" className="btn-primary !px-10 !py-4">Ver toda la colección →</Link></div>
        </motion.div>
      </div>
    </section>
  );
}

export default function Inicio() {
  const nav = useNavigate(); const reducido = useReducedMotion();
  const [q, setQ] = useState(''), [tipo, setTipo] = useState(''), [categoria, setCategoria] = useState('');
  const [cats, setCats] = useState([]), [stats, setStats] = useState(null), [lista, setLista] = useState(null), [destacados, setDestacados] = useState([]), [galeria, setGaleria] = useState([]);
  const dest = destacados[0];
  useEffect(() => { api.categorias().then(setCats); api.estadisticas().then(setStats); 
    const cargar = async (params, set, min) => { let l = await api.productos({ orden: 'descuento', destacado: 'true', ...params }); if (l.length < min) l = await api.productos({ orden: 'descuento', ...params }); set(l); }; // destacados = con foto y precio razonable; si no hay, todos
    cargar({ con_descuento: 'true', limite: 8 }, setDestacados, 4); cargar({ limite: 14 }, setGaleria, 6); }, []);
  useEffect(() => { setLista(null); api.ofertas({ tipo, categoria, limite: 12 }).then(setLista); }, [tipo, categoria]);
  const buscar = e => { e.preventDefault(); nav(`/buscar?q=${encodeURIComponent(q)}`); };
  const hero = useRef(null); const { scrollYProgress: sh } = useScroll({ target: hero, offset: ['start start', 'end start'] });
  const videoY = useTransform(sh, [0, 1], ['0%', '22%']), heroO = useTransform(sh, [0, 0.8], [1, 0]), tituloY = useTransform(sh, [0, 1], ['0%', '-16%']);
  const mx = useSpring(useMotionValue(0), { stiffness: 60, damping: 18 }), my = useSpring(useMotionValue(0), { stiffness: 60, damping: 18 });
  const mover = e => { mx.set(e.clientX / window.innerWidth - 0.5); my.set(e.clientY / window.innerHeight - 0.5); };
  const c1x = useTransform(mx, [-0.5, 0.5], [16, -16]), c1y = useTransform(my, [-0.5, 0.5], [10, -10]), c2x = useTransform(mx, [-0.5, 0.5], [-26, 26]), c2y = useTransform(my, [-0.5, 0.5], [-16, 16]), wx = useTransform(mx, [-0.5, 0.5], [26, -26]), wy = useTransform(my, [-0.5, 0.5], [14, -14]);
  const cta = useRef(null); const { scrollYProgress: sc } = useScroll({ target: cta, offset: ['start end', 'end start'] }); const ctaV = useTransform(sc, [0, 1], ['-8%', '8%']);

  return (
    <div>
      {/* HERO */}
      <section ref={hero} onMouseMove={mover} className="dark-sec relative isolate flex min-h-[100svh] items-center overflow-hidden">
        <motion.div style={{ y: reducido ? 0 : videoY }} className="absolute inset-0 -z-20 scale-110"><VideoBg /></motion.div>
        <div className="absolute inset-0 -z-20 bg-gradient-to-b from-bg/50 via-transparent to-bg" /><div className="absolute inset-0 -z-20 bg-gradient-to-r from-bg/80 via-bg/20 to-transparent" />
        <motion.div style={{ x: wx, y: wy }} className="display text-stroke-brand pointer-events-none absolute inset-x-0 top-[12%] -z-10 select-none text-center text-[clamp(9rem,34vw,36rem)] leading-none opacity-60" aria-hidden="true">
          {dest ? `−${pct(dest)}%` : 'DROPLY'}</motion.div>
        <motion.div style={{ opacity: heroO, y: reducido ? 0 : tituloY }} className="mx-auto w-full max-w-7xl px-5 pb-32 pt-36">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.2 }} className="eyebrow mb-7 flex items-center gap-4 text-brand"><span className="h-px w-12 bg-brand" />Radar de precios · Perú · 2026</motion.div>
          <SplitWords text="Compra cuando el *precio* es real." delay={2.3} className="display max-w-4xl text-[clamp(3rem,8.6vw,7.6rem)] leading-[0.98]" />
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.1, duration: 0.8 }} className="mt-8 max-w-md text-base leading-relaxed text-ink/75 sm:text-lg">
            Guardamos el historial de cada precio y te mostramos únicamente las rebajas que de verdad lo son.
          </motion.p>
          <motion.form initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.25, duration: 0.8 }} onSubmit={buscar} className="mt-10 flex max-w-md items-center border-b border-white/50">
            <input className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-white/50" value={q} onChange={e => setQ(e.target.value)} placeholder="Busca zapatillas, refrigeradora, laptop…" aria-label="Buscar producto" />
            <Magnetic fuerza={0.25}><button className="eyebrow whitespace-nowrap px-3 py-2 text-brand">Buscar →</button></Magnetic>
          </motion.form>
        </motion.div>
        {dest && <motion.div style={{ x: c1x, y: c1y }} className="absolute right-[5%] top-[22%] hidden w-[320px] lg:block xl:right-[9%]">
          <Link to={`/producto/${dest.id}`} className="group block"><div className="relative"><div className="absolute -inset-px border border-brand/60 transition duration-700 group-hover:translate-x-3 group-hover:translate-y-3" style={{ transform: 'translate(14px,14px)' }} />
            <ProductImage src={dest.imagen_url} directa={dest.imagen_directa} categoria={dest.categoria_slug} alt={dest.nombre} className="relative aspect-[4/5] w-full shadow-2xl" />
            <div className="absolute left-0 top-5 bg-brand px-4 py-2 text-xs font-medium tracking-[0.2em] text-bg">−{pct(dest)}%</div></div></Link>
        </motion.div>}
        {dest && <motion.div style={{ x: c2x, y: c2y }} className="absolute bottom-[13%] right-[3%] hidden w-80 lg:block xl:right-[6%]"><div className="glass animate-rise space-y-2 p-5">
          <div className="eyebrow text-brand">{dest.marca || dest.categoria} · {dest.tienda}</div>
          <div className="line-clamp-2 text-sm leading-snug">{dest.nombre}</div>
          <div className="flex items-baseline gap-3"><span className="display text-3xl">{sol(dest.precio_actual)}</span>{antes(dest) && <s className="text-sm text-white/60">{sol(antes(dest))}</s>}<span className="text-sm tracking-wide text-brand">−{pct(dest)}%</span></div></div></motion.div>}
        <div className="absolute inset-x-0 bottom-6 mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-5" aria-label="Colecciones">
          {cats.slice(0, 6).map(c => <Link key={c.slug} to={`/buscar?categoria=${c.slug}&con_descuento=true`} className="eyebrow border-b border-transparent pb-1 text-white/80 transition hover:border-brand hover:text-brand">{c.nombre}</Link>)}
        </div>
      </section>

      <Marquee className="border-b border-line py-8" items={['Oechsle', 'Promart', 'Plaza Vea', 'Wong', 'Liquidaciones reales', 'Sin falsas ofertas']} />

      <Pasarela productos={destacados.slice(0, 6)} />

      <Galeria productos={galeria} />

      <Escena />

      {/* OFERTAS */}
      <section aria-labelledby="ofertas" className="mx-auto max-w-7xl px-5 py-28">
        <Reveal><div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6"><div><div className="eyebrow mb-3 text-brand">Selección</div><h2 id="ofertas" className="display text-4xl sm:text-6xl">Ofertas que <span className="serif italic">sí</span> lo son</h2></div>
          <Link to="/buscar?solo_ofertas=true" className="btn-ghost">Ver todas →</Link></div></Reveal>
        <div className="mb-4 flex flex-wrap gap-2" role="tablist">{TABS.map(([v, t]) => <button key={v} role="tab" aria-selected={tipo === v} onClick={() => setTipo(v)} className={`chip ${tipo === v ? 'chip-on' : ''}`}>{t}</button>)}</div>
        <div className="mb-10 flex gap-2 overflow-x-auto pb-1"><button onClick={() => setCategoria('')} className={`chip shrink-0 ${!categoria ? 'chip-on' : ''}`}>Todas</button>
          {cats.map(c => <button key={c.slug} onClick={() => setCategoria(c.slug)} className={`chip shrink-0 ${categoria === c.slug ? 'chip-on' : ''}`}>{c.nombre}</button>)}</div>
        {!lista ? <Cargando /> : lista.length === 0 ? <Vacio titulo="Sin ofertas en esta categoría" texto="Prueba con otra categoría o tipo de oferta." /> :
          <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{lista.map((p, i) => <Reveal key={`${tipo}${categoria}${p.id}`} delay={(i % 3) * 0.08}><TarjetaProducto p={p} i={i} /></Reveal>)}</div>}
      </section>

      {/* CIFRAS */}
      <section className="border-y border-line bg-panel2/60 py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 text-center sm:grid-cols-3">
          {[['Ofertas activas', stats?.ofertas], ['Tiendas observadas', stats?.tiendas], ['Precios registrados', stats?.capturas]].map(([t, v], i) => (
            <Reveal key={t} delay={i * 0.1}><div className="display text-7xl sm:text-8xl"><CountUp to={v} /></div><div className="eyebrow mt-3 text-mute">{t}</div></Reveal>))}
        </div>
      </section>

      {/* TIPOS */}
      <section aria-label="Veredictos" className="mx-auto grid max-w-7xl gap-px px-5 py-28 lg:grid-cols-3">
        <div className="mb-10 lg:col-span-3"><div className="eyebrow mb-3 text-brand">Criterio</div><SplitWords as="h2" inView text="Tres veredictos, *ninguno* es opinión" className="display text-4xl sm:text-6xl" /></div>
        {[['liquidacion_real', 'Al menos 15 % por debajo de la mediana de 30 días del mismo producto en la misma tienda.'],
          ['posible_error_precio', 'Cae 50 % o más frente a su mediana y es 40 % más barato que en otras tiendas. Se verifica dos veces antes de avisarte.'],
          ['descuento_aparente', 'El precio se inflaba artificialmente en los 14 días previos. Lo marcamos y no te enviamos alerta.']].map(([t, d], i) => (
          <Reveal key={t} delay={i * 0.1}><div className="card card-hover h-full space-y-5 p-8"><EtiquetaOferta tipo={t} /><p className="leading-relaxed text-mute">{d}</p></div></Reveal>))}
      </section>

      {/* CTA */}
      <section ref={cta} className="dark-sec relative isolate flex min-h-[80vh] items-center justify-center overflow-hidden text-center">
        <motion.div style={{ y: reducido ? 0 : ctaV }} className="absolute inset-0 -z-10 scale-125"><VideoBg src="cta" /></motion.div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-bg via-bg/30 to-bg" />
        <div className="mx-auto max-w-4xl px-5 py-24">
          <Reveal><div className="eyebrow mb-6 text-brand">Membresía gratuita</div><h2 className="display text-[clamp(2.8rem,8vw,6.5rem)] leading-[1]">Deja de adivinar. Compra <span className="serif italic text-brand">bien</span>.</h2></Reveal>
          <Reveal delay={0.15}><p className="mx-auto mt-6 max-w-lg text-ink/75">Crea tu cuenta, sigue los productos que deseas y recibe la alerta cuando el precio sea verdaderamente bueno.</p>
            <div className="mt-10 flex flex-wrap justify-center gap-3"><Magnetic><Link to="/registro" className="btn-primary !bg-brand !text-bg !px-10 !py-4">Crear cuenta</Link></Magnetic><Link to="/buscar" className="btn-ghost !px-10 !py-4">Explorar colección</Link></div></Reveal>
        </div>
      </section>
    </div>
  );
}
