import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';
import { sol } from '../services/format.js';

const TABS = ['Datos reales', 'Integraciones', 'Tiendas', 'Usuarios', 'Parámetros', 'Simulador'];
export default function Admin() {
  const [tab, setTab] = useState('Datos reales');
  return (
    <div className="space-y-5"><div><h1 className="text-2xl font-bold tracking-tight">Panel de administración</h1><p className="text-sm text-mute">Gestiona tiendas, usuarios y parámetros del motor de detección (RF12).</p></div>
      <div className="flex gap-2 overflow-x-auto" role="tablist">{TABS.map(t => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`chip shrink-0 ${tab === t ? 'chip-on' : ''}`}>{t}</button>)}</div>
      {tab === 'Datos reales' && <DatosReales />}{tab === 'Integraciones' && <Integraciones />}{tab === 'Tiendas' && <Tiendas />}{tab === 'Usuarios' && <Usuarios />}{tab === 'Parámetros' && <Parametros />}{tab === 'Simulador' && <Simulador />}</div>
  );
}
const Tabla = ({ cols, children }) => <div className="card overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-line text-xs uppercase tracking-wide text-mute"><tr>{cols.map(c => <th key={c} className="px-4 py-3 font-medium">{c}</th>)}</tr></thead><tbody className="divide-y divide-line">{children}</tbody></table></div>;
function Tiendas() {
  const toast = useToast(); const [l, setL] = useState([]); const [f, setF] = useState({ nombre: '', url_base: '', adaptador: 'vtex' });
  const cargar = () => api.admin.tiendas().then(setL); useEffect(() => { cargar(); }, []);
  const crear = async e => { e.preventDefault(); try { await api.admin.crearTienda(f); toast('Tienda registrada.'); setF({ nombre: '', url_base: '', adaptador: 'vtex' }); cargar(); } catch (x) { toast(x.message, 'error'); } };
  const alternar = async t => { await api.admin.editarTienda(t.id, { activa: !t.activa }); cargar(); };
  return <div className="space-y-4"><Tabla cols={['Tienda', 'URL base', 'Adaptador', 'Cada', 'Estado']}>{l.map(t => <tr key={t.id}><td className="px-4 py-3 font-medium">{t.nombre}</td><td className="px-4 py-3 text-mute">{t.url_base}</td><td className="px-4 py-3">{t.adaptador}</td><td className="px-4 py-3">{t.frecuencia_minutos} min</td>
    <td className="px-4 py-3"><button className={`chip ${t.activa ? 'chip-on' : ''}`} onClick={() => alternar(t)}>{t.activa ? 'Activa' : 'Pausada'}</button></td></tr>)}</Tabla>
    <form onSubmit={crear} className="card grid gap-3 p-5 sm:grid-cols-4"><input className="input" required placeholder="Nombre" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /><input className="input sm:col-span-2" required type="url" placeholder="https://www.tienda.pe" value={f.url_base} onChange={e => setF({ ...f, url_base: e.target.value })} />
      <button className="btn-primary">+ Registrar tienda</button><p className="text-xs text-mute sm:col-span-4">Antes de activar una tienda confirma su plataforma, sus términos de uso y su archivo robots.txt (RN07).</p></form></div>;
}
function Usuarios() {
  const toast = useToast(); const [l, setL] = useState([]); const cargar = () => api.admin.usuarios().then(setL); useEffect(() => { cargar(); }, []);
  const cambiar = async (u, b) => { await api.admin.editarUsuario(u.id, b); toast('Usuario actualizado.'); cargar(); };
  return <Tabla cols={['Usuario', 'Correo', 'Verificado', 'Plan', 'Rol']}>{l.map(u => <tr key={u.id}><td className="px-4 py-3 font-medium">{u.nombre}</td><td className="px-4 py-3 text-mute">{u.correo}</td><td className="px-4 py-3">{u.correo_verificado ? '✔' : '—'}</td>
    <td className="px-4 py-3"><select className="input !w-32 !py-1.5" value={u.plan} onChange={e => cambiar(u, { plan: e.target.value })}><option value="gratuito">gratuito</option><option value="premium">premium</option></select></td>
    <td className="px-4 py-3"><select className="input !w-28 !py-1.5" value={u.rol} onChange={e => cambiar(u, { rol: e.target.value })}><option value="usuario">usuario</option><option value="admin">admin</option></select></td></tr>)}</Tabla>;
}
function Parametros() {
  const toast = useToast(); const [l, setL] = useState([]); useEffect(() => { api.admin.parametros().then(setL); }, []);
  const guardar = async e => { e.preventDefault(); const b = Object.fromEntries(l.map(p => [p.clave, Number(p.valor)])); try { await api.admin.guardarParametros(b); toast('Parámetros guardados.'); } catch (x) { toast(x.message, 'error'); } };
  return <form onSubmit={guardar} className="card space-y-3 p-5"><div className="grid gap-3 sm:grid-cols-2">{l.map((p, i) => <div key={p.clave}><label className="label" htmlFor={p.clave}>{p.clave}</label>
    <input id={p.clave} type="number" step="any" className="input" value={p.valor} onChange={e => setL(l.map((x, j) => j === i ? { ...x, valor: e.target.value } : x))} /><p className="mt-1 text-xs text-mute">{p.descripcion}</p></div>)}</div><button className="btn-primary">Guardar parámetros</button></form>;
}
function Simulador() {
  const toast = useToast(); const [pid, setPid] = useState(''), [pr, setPr] = useState(''), [r, setR] = useState(null), [prods, setProds] = useState([]);
  useEffect(() => { api.productos({ limite: 60, orden: 'nombre' }).then(setProds); }, []);
  const sel = prods.find(p => p.id === Number(pid));
  const enviar = async e => { e.preventDefault(); try { setR(await api.admin.simular(Number(pid), Number(pr))); toast('Captura registrada y analizada.'); } catch (x) { toast(x.message, 'error'); } };
  return <div className="grid gap-4 lg:grid-cols-2"><form onSubmit={enviar} className="card space-y-4 p-5"><h2 className="font-semibold">Simular una captura de precio</h2><p className="text-sm text-mute">Registra un precio nuevo, ejecuta el motor de detección y envía alertas a los seguidores. Una caída mayor al 60 % pasa por la doble verificación.</p>
    <div><label className="label" htmlFor="sp">Producto</label><select id="sp" required className="input" value={pid} onChange={e => setPid(e.target.value)}><option value="">Elige un producto…</option>{prods.map(p => <option key={p.id} value={p.id}>{p.nombre} — {p.tienda}</option>)}</select></div>
    <div><label className="label" htmlFor="pr">Nuevo precio (S/)</label><input id="pr" required type="number" min="1" step="0.01" className="input" value={pr} onChange={e => setPr(e.target.value)} placeholder={sel ? `Actual: ${sol(sel.precio_actual)}` : ''} /></div>
    <div className="flex gap-2"><button className="btn-primary">Registrar y analizar</button>{sel && <button type="button" className="btn-ghost" onClick={() => setPr(String(Math.round(sel.precio_actual * 0.25)))}>−75 %</button>}</div></form>
    <div className="card p-5"><h2 className="mb-3 font-semibold">Resultado</h2>{r ? <pre className="overflow-x-auto rounded-xl bg-panel2 p-4 text-xs">{JSON.stringify(r, null, 2)}</pre> : <p className="text-sm text-mute">Aquí verás la oferta detectada (tipo, descuento y puntaje).</p>}</div></div>;
}

function DatosReales() {
  const toast = useToast(); const [e, setE] = useState(null), [d, setD] = useState(null);
  const leer = () => api.admin.estadoImportacion().then(setE);
  useEffect(() => { leer(); }, []);
  useEffect(() => { if (!e?.corriendo) return; const t = setInterval(leer, 2000); return () => clearInterval(t); }, [e?.corriendo]);
  const iniciar = async () => { try { setE(await api.admin.importar()); toast('Importación iniciada.'); } catch (x) { toast(x.message, 'error'); } };
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
      <div className="card space-y-4 p-5"><h2 className="font-medium">Importar productos reales</h2>
        <p className="text-sm text-mute">Consulta las tiendas configuradas (Oechsle, Promart, Plaza Vea, Wong, Metro por VTEX; Ripley y Falabella con lector experimental), trae los productos con descuento de 20 % o más con su foto, precio y precio anterior, y los publica en la plataforma. Respeta robots.txt y espera entre solicitudes.</p>
        <button className="btn-primary w-full" disabled={e?.corriendo} onClick={iniciar}>{e?.corriendo ? 'Importando…' : 'Importar ahora'}</button>
        {e?.resultado && <p className="text-sm">Última importación: <b>{e.resultado.importados}</b> productos.</p>}
        <button className="btn-ghost w-full" onClick={async () => { try { setD(await api.admin.diagnostico()); } catch (x) { toast(x.message, 'error'); } }}>Diagnosticar imágenes</button>
        {d && <div className="space-y-2 text-sm"><p><b>{d.con_imagen}</b> de <b>{d.productos}</b> productos tienen imagen.</p>
          {d.porTienda?.map(t => <p key={t.tienda} className="text-mute">{t.tienda}: {t.con_imagen}/{t.total}</p>)}
          {d.pruebas?.map(p => <p key={p.id} className={p.ok ? 'text-brand' : 'text-bad'}>{p.ok ? '✓' : '✗'} {p.tienda} · {p.nombre.slice(0, 34)} — {p.detalle}</p>)}</div>}</div>
      <div className="card p-5"><h2 className="mb-3 font-medium">Registro</h2>
        <pre className="max-h-80 overflow-auto bg-panel2 p-4 text-xs leading-relaxed">{e?.log?.length ? e.log.join('\n') : 'Aún no se ha ejecutado una importación.'}</pre></div>
    </div>
  );
}

function Integraciones() {
  const toast = useToast(); const [l, setL] = useState([]), [v, setV] = useState({});
  const cargar = () => api.admin.ajustes().then(x => { setL(x); setV(Object.fromEntries(x.map(c => [c.clave, c.valor]))); });
  useEffect(() => { cargar(); }, []);
  const guardar = async e => { e.preventDefault(); try { setL(await api.admin.guardarAjustes(v)); toast('Integraciones guardadas y aplicadas.'); cargar(); } catch (x) { toast(x.message, 'error'); } };
  const grupos = [...new Set(l.map(c => c.etiqueta.split(' · ')[0]))];
  return (
    <form onSubmit={guardar} className="space-y-6">
      <p className="text-sm text-mute">Estos valores se guardan en la base de datos y se aplican al instante (sin reiniciar). Déjalos en blanco para desactivar una integración. IA gratuita: Gemini (Google AI Studio) o Groq; usa <code>ollama</code> para un modelo local.</p>
      {grupos.map(g => <div key={g} className="card space-y-3 p-5"><h2 className="eyebrow text-brand">{g}</h2><div className="grid gap-3 sm:grid-cols-2">{l.filter(c => c.etiqueta.startsWith(g)).map(c => (
        <div key={c.clave}><label className="label" htmlFor={c.clave}>{c.etiqueta.split(' · ')[1]}</label><input id={c.clave} className="input" type={c.secreto ? 'password' : 'text'} autoComplete="off" value={v[c.clave] ?? ''} onChange={e => setV({ ...v, [c.clave]: e.target.value })} placeholder={c.secreto && c.configurado ? 'configurado' : ''} /></div>))}</div></div>)}
      <button className="btn-primary">Guardar integraciones</button>
    </form>
  );
}
