import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import Lenis from 'lenis';
import { Cursor, Preloader } from './components/fx.jsx';
import Layout from './components/Layout.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Inicio from './pages/Inicio.jsx';
import Busqueda from './pages/Busqueda.jsx';
import Detalle from './pages/Detalle.jsx';
import Seguimientos from './pages/Seguimientos.jsx';
import Alertas from './pages/Alertas.jsx';
import Admin from './pages/Admin.jsx';
import { Login, Registro, Verificar, Recuperar } from './pages/Auth.jsx';

function Protegida({ children, admin }) {
  const { usuario, cargando } = useAuth();
  if (cargando) return <div className="card h-40 animate-pulse" />;
  if (!usuario) return <Navigate to="/ingresar" replace />;
  if (admin && usuario.rol !== 'admin') return <Navigate to="/" replace />;
  return children;
}
function useScrollSuave() {
  const reducido = useReducedMotion();
  useEffect(() => {
    if (reducido) return;
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true }); let id;
    const raf = t => { lenis.raf(t); id = requestAnimationFrame(raf); }; id = requestAnimationFrame(raf);
    return () => { cancelAnimationFrame(id); lenis.destroy(); };
  }, [reducido]);
}
export default function App() {
  useScrollSuave();
  return (<>
    <Preloader /><Cursor />
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} /><Route path="buscar" element={<Busqueda />} /><Route path="producto/:id" element={<Detalle />} />
        <Route path="seguimientos" element={<Protegida><Seguimientos /></Protegida>} /><Route path="alertas" element={<Protegida><Alertas /></Protegida>} />
        <Route path="admin" element={<Protegida admin><Admin /></Protegida>} />
        <Route path="ingresar" element={<Login />} /><Route path="registro" element={<Registro />} /><Route path="verificar" element={<Verificar />} /><Route path="recuperar" element={<Recuperar />} /><Route path="restablecer" element={<Recuperar />} />
        <Route path="*" element={<div className="card p-12 text-center"><h1 className="text-2xl font-bold">Página no encontrada</h1></div>} />
      </Route>
    </Routes>
  </>);
}
