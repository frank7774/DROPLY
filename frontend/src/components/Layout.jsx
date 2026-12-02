import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { Link, NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { DEMO } from '../services/api.js';
import GoogleOneTap from './GoogleOneTap.jsx';
import Asistente from './Asistente.jsx';
import InstalarApp from './InstalarApp.jsx';

const I = { inicio: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16l-4-4', seguir: 'M12 21s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z', alerta: 'M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16zM10 21h4', cuenta: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0' };
const Icono = ({ d }) => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

function NavLinkAnim({ to, end, children }) {
  return <NavLink to={to} end={end} className={({ isActive }) => `group relative px-3 py-2 text-sm font-medium transition ${isActive ? 'text-ink' : 'text-mute hover:text-ink'}`}>
    {({ isActive }) => <>{children}<span className={`absolute inset-x-3 -bottom-0.5 h-px origin-left bg-current transition-transform duration-500 ${isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`} /></>}</NavLink>;
}
export default function Layout() {
  const { usuario, logout } = useAuth(); const nav = useNavigate(); const { pathname } = useLocation(); const outlet = useOutlet();
  const [scrolled, setScrolled] = useState(false); const primera = useRef(true);
  const { scrollY, scrollYProgress } = useScroll(); useMotionValueEvent(scrollY, 'change', v => setScrolled(v > 40));
  useEffect(() => { window.scrollTo(0, 0); primera.current = false; }, [pathname]);
  const home = pathname === '/';
  const tab = ({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] uppercase tracking-[0.15em] ${isActive ? 'text-ink' : 'text-mute'}`;
  return (
    <div className="flex min-h-screen flex-col pb-16 md:pb-0">
      {DEMO && <div className="relative z-50 bg-brand/15 px-4 py-1.5 text-center text-xs text-brand">Demostración con datos simulados (las fotos reales de las tiendas aparecen al ejecutar iniciar.bat / iniciar.sh) · camila@droply.pe · Droply2026!</div>}
      <motion.div aria-hidden="true" className="fixed inset-x-0 top-0 z-[70] h-[2px] origin-left bg-brand" style={{ scaleX: scrollYProgress }} />
      <motion.header initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 2.0, duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }}
        className={`fixed inset-x-0 z-40 transition-all duration-500 ${DEMO ? 'top-[28px]' : 'top-0'} ${home && !scrolled ? 'dark-sec !bg-transparent border-b border-white/15' : 'border-b border-line bg-bg/90 backdrop-blur-md'}`}>
        <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-5">
          <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
            <NavLinkAnim to="/" end>Inicio</NavLinkAnim><NavLinkAnim to="/buscar">Colección</NavLinkAnim>
            {usuario && <><NavLinkAnim to="/seguimientos">Seguidos</NavLinkAnim><NavLinkAnim to="/alertas">Alertas</NavLinkAnim></>}
            {usuario?.rol === 'admin' && <NavLinkAnim to="/admin">Admin</NavLinkAnim>}
          </nav>
          <Link to="/" className="display col-start-1 pl-[0.4em] text-xl uppercase tracking-[0.4em] md:col-start-2 md:text-2xl">Droply</Link>
          <div className="col-start-3 flex items-center justify-end gap-2">
            <InstalarApp />
            {usuario ? <><span className="eyebrow hidden text-mute lg:inline">{usuario.nombre}</span><button className="btn-ghost !py-2" onClick={() => { logout(); nav('/'); }}>Salir</button></>
              : <><Link to="/ingresar" className="btn-ghost !py-2">Ingresar</Link><Link to="/registro" className="btn-primary !py-2 hidden sm:inline-flex">Crear cuenta</Link></>}
          </div>
        </div>
      </motion.header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.main key={pathname} className={home ? 'flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-28'}
          initial={{ opacity: 0, y: 26, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -14, filter: 'blur(6px)' }} transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}>
          {outlet}
        </motion.main>
      </AnimatePresence>
      {!primera.current && <motion.div key={`cortina-${pathname}`} aria-hidden="true" className="dark-sec pointer-events-none fixed inset-0 z-[80] grid place-items-center"
        initial={{ y: '100%' }} animate={{ y: ['100%', '0%', '0%', '-100%'] }} transition={{ duration: 0.95, times: [0, 0.38, 0.52, 1], ease: [0.76, 0, 0.24, 1] }}><span className="display pl-[0.4em] text-3xl uppercase tracking-[0.4em] text-brand">Droply</span></motion.div>}

      <footer className="dark-sec mt-10">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
          <div><div className="display text-3xl uppercase tracking-[0.35em]">Droply</div><p className="mt-4 max-w-sm text-sm leading-relaxed text-mute">Observamos los precios de las tiendas del Perú para que compres solo cuando la rebaja es verdadera.</p></div>
          <div className="space-y-2 text-sm"><div className="eyebrow text-brand">Explorar</div><Link className="block text-mute hover:text-ink" to="/buscar">Colección</Link><Link className="block text-mute hover:text-ink" to="/buscar?con_descuento=true">Mayores rebajas</Link><Link className="block text-mute hover:text-ink" to="/registro">Crear cuenta</Link></div>
          <div className="space-y-2 text-xs leading-relaxed text-mute"><div className="eyebrow text-brand">Aviso</div>Droply no vende productos ni procesa pagos: te lleva a la tienda oficial. Algunos enlaces pueden ser de afiliado y se identifican. El precio vinculante es el de la tienda. Datos personales tratados conforme a la Ley N.º 29733.</div>
        </div>
        <div className="border-t border-line py-5 text-center text-[11px] uppercase tracking-[0.25em] text-mute">Proyecto académico · Universidad Continental · Desarrollo de Aplicaciones Web · 2026</div>
      </footer>
      <GoogleOneTap /><Asistente />
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-bg/95 backdrop-blur-md md:hidden" aria-label="Navegación móvil" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <NavLink to="/" end className={tab}><Icono d={I.inicio} />Inicio</NavLink><NavLink to="/buscar" className={tab}><Icono d={I.buscar} />Explorar</NavLink>
        <NavLink to="/seguimientos" className={tab}><Icono d={I.seguir} />Seguidos</NavLink><NavLink to="/alertas" className={tab}><Icono d={I.alerta} />Alertas</NavLink>
        <NavLink to={usuario ? (usuario.rol === 'admin' ? '/admin' : '/alertas') : '/ingresar'} className={tab}><Icono d={I.cuenta} />Cuenta</NavLink>
      </nav>
    </div>
  );
}
