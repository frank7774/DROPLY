import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import GraficoHistorial from '../components/GraficoHistorial.jsx';
import { EtiquetaOferta, Puntaje, Cargando, ProductImage } from '../components/ui.jsx';
import { hace, porConfirmar, sol } from '../services/format.js';

const Dato = ({ t, v, extra }) => <div className="rounded-xl bg-panel2/70 p-3.5"><div className="text-xs uppercase tracking-wide text-mute">{t}</div><div className="mt-1 text-xl font-bold tabular-nums">{v}</div>{extra && <div className="text-xs text-mute">{extra}</div>}</div>;
export default function Detalle() {
  const { id } = useParams(); const { usuario } = useAuth(); const toast = useToast(); const nav = useNavigate();
  const [p, setP] = useState(null), [h, setH] = useState(null), [objetivo, setObjetivo] = useState(''), [err, setErr] = useState('');
  useEffect(() => { setP(null); setErr(''); api.producto(id).then(setP).catch(e => setErr(e.message)); api.historial(id, 90).then(setH); }, [id]);
  if (err) return <div className="card p-10 text-center"><p className="text-bad">{err}</p><Link to="/buscar" className="btn-ghost mt-4">Volver a explorar</Link></div>;
  if (!p) return <Cargando n={2} />;
  const accion = async fn => { if (!usuario) return nav('/ingresar'); try { await fn(); } catch (e) { toast(e.message, 'error'); } };
  const seguir = () => accion(async () => { await api.seguir(p.id, objetivo ? Number(objetivo) : null); toast('Producto agregado a tus seguimientos.'); });
  const reportar = () => accion(async () => { const r = await api.reportar(p.oferta_id, 'Oferta caducada o incorrecta'); toast(r.oculta ? 'Gracias. La oferta fue ocultada.' : 'Gracias por tu reporte.'); });
  const ahorro = p.mediana_30d ? p.mediana_30d - p.precio_actual : 0;
  const mejor = p.comparacion?.length ? Math.min(...p.comparacion.map(c => c.precio_actual)) : null;
  return (
    <div className="space-y-5">
      <nav className="text-sm text-mute" aria-label="Migas de pan"><Link to="/" className="hover:text-ink">Inicio</Link> / <Link to={`/buscar?categoria=${p.categoria_slug}`} className="hover:text-ink">{p.categoria}</Link></nav>
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="card animate-rise p-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <ProductImage src={p.imagen_url} directa={p.imagen_directa} categoria={p.categoria_slug} alt={p.nombre} className="h-28 w-28 shrink-0 rounded-2xl sm:h-36 sm:w-36" />
            <div className="min-w-0 flex-1"><div className="mb-2 flex flex-wrap items-center gap-2"><span className="rounded-md bg-panel2 px-2 py-0.5 text-xs font-medium">{p.tienda}</span><EtiquetaOferta tipo={p.oferta_tipo || (p.descuento_anunciado_pct ? 'anunciado' : null)} /></div>
              <h1 className="text-3xl leading-tight sm:text-4xl">{p.nombre}</h1></div>
            <Puntaje valor={p.puntaje} size={64} />
          </div>
          <div className="mt-5 flex flex-wrap items-end gap-x-5 gap-y-1"><div className="display text-5xl tabular-nums sm:text-6xl">{sol(p.precio_actual)}</div>{(p.descuento_pct ?? p.descuento_anunciado_pct) > 0 && <div className="display pb-1 text-3xl text-brand">−{Math.round(p.descuento_pct ?? p.descuento_anunciado_pct)}%</div>}
            {p.mediana_30d && <div className="pb-1 text-sm text-mute">Mediana 30 d: <s>{sol(p.mediana_30d)}</s>{ahorro > 0 && <span className="ml-2 font-semibold text-brand">Ahorras {sol(ahorro)}</span>}</div>}</div>
          <p className={`mt-1 text-xs ${porConfirmar(p.verificada_en) ? 'text-warn' : 'text-mute'}`}>{porConfirmar(p.verificada_en) ? 'Por confirmar · ' : 'Última verificación '}{hace(p.verificada_en)}. El precio vinculante es el de la tienda.</p>
          <div className="mt-6"><h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-mute">Historial de precios · 90 días</h2>
            {!h ? <div className="h-72 animate-pulse rounded-xl bg-panel2/60" /> : <GraficoHistorial datos={h} mediana={p.mediana_30d} minimo={p.minimo_90d} />}</div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4"><Dato t="Precio actual" v={sol(p.precio_actual)} /><Dato t="Mediana 30 d" v={sol(p.mediana_30d)} /><Dato t="Mínimo 90 d" v={sol(p.minimo_90d)} /><Dato t="Descuento" v={p.descuento_pct ? `−${Math.round(p.descuento_pct)} %` : '—'} extra="vs. mediana" /></div>
        </section>
        <aside className="space-y-4 lg:col-span-4">
          <div className="card animate-rise p-5" style={{ animationDelay: '80ms' }}>
            <h2 className="mb-3 font-semibold">Seguir este producto</h2>
            <label className="label" htmlFor="obj">Precio objetivo (opcional)</label>
            <input id="obj" type="number" min="1" className="input mb-3" value={objetivo} onChange={e => setObjetivo(e.target.value)} placeholder={`Ej. ${Math.round(p.precio_actual * 0.9)}`} />
            <button className="btn-primary w-full" onClick={seguir}>♥ Seguir y recibir alertas</button>
            <a href={p.url} target="_blank" rel="noopener noreferrer sponsored" className="btn-ghost mt-2 w-full">Ir a la tienda ↗</a>
            {p.oferta_id && <button className="mt-3 w-full text-center text-xs text-mute underline-offset-2 hover:text-bad hover:underline" onClick={reportar}>Reportar oferta caducada o incorrecta</button>}
          </div>
          <div className="card animate-rise p-5" style={{ animationDelay: '140ms' }}>
            <h2 className="mb-3 font-semibold">Comparación entre tiendas</h2>
            {!p.comparacion?.length ? <p className="text-sm text-mute">No hay otras tiendas para este producto.</p> :
              <ul className="space-y-2">{[{ id: p.id, tienda: p.tienda, precio_actual: p.precio_actual, actual: true }, ...p.comparacion].sort((a, b) => a.precio_actual - b.precio_actual).map(c => (
                <li key={c.id}><Link to={`/producto/${c.id}`} className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-sm transition hover:border-brand/50 ${c.actual ? 'border-brand/50 bg-brand/5' : 'border-line'}`}>
                  <span className="font-medium">{c.tienda}{c.actual && <span className="ml-2 text-xs text-mute">(esta)</span>}</span>
                  <span className="flex items-center gap-2 font-bold tabular-nums">{sol(c.precio_actual)}{c.precio_actual === Math.min(mejor ?? Infinity, p.precio_actual) && <span className="rounded-md bg-brand/15 px-1.5 py-0.5 text-[10px] text-brand">MEJOR</span>}</span></Link></li>))}</ul>}
          </div>
        </aside>
      </div>
    </div>
  );
}
