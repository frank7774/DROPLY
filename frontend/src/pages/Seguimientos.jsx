import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useToast } from '../components/Toast.jsx';
import { EtiquetaOferta, Vacio, Cargando } from '../components/ui.jsx';
import { sol } from '../services/format.js';

export default function Seguimientos() {
  const toast = useToast(); const [lista, setLista] = useState(null);
  const cargar = () => api.seguimientos().then(setLista).catch(e => toast(e.message, 'error'));
  useEffect(() => { cargar(); }, []); // eslint-disable-line
  const guardar = async (s, valor) => { try { await api.editarSeguimiento(s.id, { precio_objetivo: valor ? Number(valor) : null }); toast('Precio objetivo actualizado.'); cargar(); } catch (e) { toast(e.message, 'error'); } };
  const alternar = async s => { await api.editarSeguimiento(s.id, { activa: !s.activa }); cargar(); };
  const quitar = async s => { await api.quitarSeguimiento(s.id); toast('Seguimiento eliminado.'); cargar(); };
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold tracking-tight">Mis seguimientos</h1><p className="text-sm text-mute">Te avisaremos cuando un producto alcance tu precio objetivo o se detecte una oferta real.</p></div>
      {!lista ? <Cargando n={3} /> : lista.length === 0 ? <Vacio titulo="Aún no sigues productos" texto="Explora las ofertas y toca “Seguir” para recibir alertas."><Link to="/buscar" className="btn-primary mt-3">Explorar productos</Link></Vacio> :
        <ul className="grid gap-3">{lista.map(s => (
          <li key={s.id} className={`card flex flex-col gap-4 p-4 sm:flex-row sm:items-center ${s.activa ? '' : 'opacity-60'}`}>
            <div className="min-w-0 flex-1"><div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-mute"><span className="rounded-md bg-panel2 px-2 py-0.5 font-medium text-ink/80">{s.tienda}</span><EtiquetaOferta tipo={s.oferta_tipo} /></div>
              <Link to={`/producto/${s.producto_id}`} className="font-semibold hover:text-brand">{s.nombre}</Link></div>
            <div className="text-right"><div className="text-xl font-bold tabular-nums">{sol(s.precio_actual)}</div><div className="text-xs text-mute">precio actual</div></div>
            <form className="flex items-end gap-2" onSubmit={e => { e.preventDefault(); guardar(s, e.currentTarget.objetivo.value); }}>
              <div><label className="label" htmlFor={`o${s.id}`}>Objetivo</label><input id={`o${s.id}`} name="objetivo" type="number" min="1" defaultValue={s.precio_objetivo ?? ''} className="input !w-28" placeholder="S/" /></div>
              <button className="btn-ghost">Guardar</button>
            </form>
            <div className="flex gap-2"><button className="btn-ghost" onClick={() => alternar(s)}>{s.activa ? 'Pausar' : 'Activar'}</button><button className="btn-danger" onClick={() => quitar(s)} aria-label={`Eliminar ${s.nombre}`}>Quitar</button></div>
          </li>))}</ul>}
    </div>
  );
}
