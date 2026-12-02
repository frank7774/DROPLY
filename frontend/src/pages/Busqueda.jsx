import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { TarjetaProducto, Cargando, Vacio } from '../components/ui.jsx';

export default function Busqueda() {
  const [sp, setSp] = useSearchParams();
  const [cats, setCats] = useState([]), [tiendas, setTiendas] = useState([]), [res, setRes] = useState(null);
  const f = Object.fromEntries(sp.entries());
  useEffect(() => { api.categorias().then(setCats); api.tiendas().then(setTiendas); }, []);
  useEffect(() => { setRes(null); const t = setTimeout(() => api.productos({ ...f, limite: 48 }).then(setRes), 200); return () => clearTimeout(t); }, [sp]); // eslint-disable-line
  const set = (k, v) => { const n = new URLSearchParams(sp); v === '' || v === false ? n.delete(k) : n.set(k, v); setSp(n, { replace: true }); };
  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <aside className="card h-fit space-y-4 p-5 lg:sticky lg:top-24" aria-label="Filtros">
        <div><label className="label" htmlFor="q">Buscar</label><input id="q" className="input" value={f.q || ''} onChange={e => set('q', e.target.value)} placeholder="Producto o marca" /></div>
        <div><label className="label" htmlFor="c">Categoría</label><select id="c" className="input" value={f.categoria || ''} onChange={e => set('categoria', e.target.value)}><option value="">Todas</option>{cats.map(c => <option key={c.slug} value={c.slug}>{c.nombre}</option>)}</select></div>
        <div><label className="label" htmlFor="t">Tienda</label><select id="t" className="input" value={f.tienda || ''} onChange={e => set('tienda', e.target.value)}><option value="">Todas</option>{tiendas.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-2"><div><label className="label" htmlFor="mn">Mín. S/</label><input id="mn" type="number" min="0" className="input" value={f.min || ''} onChange={e => set('min', e.target.value)} /></div>
          <div><label className="label" htmlFor="mx">Máx. S/</label><input id="mx" type="number" min="0" className="input" value={f.max || ''} onChange={e => set('max', e.target.value)} /></div></div>
        <div><label className="label" htmlFor="o">Ordenar por</label><select id="o" className="input" value={f.orden || ''} onChange={e => set('orden', e.target.value)}><option value="">Mejor oferta</option><option value="descuento">Mayor descuento</option><option value="precio_asc">Precio: menor a mayor</option><option value="precio_desc">Precio: mayor a menor</option><option value="nombre">Nombre</option></select></div>
        <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[rgb(var(--brand))]" checked={f.con_descuento === 'true'} onChange={e => set('con_descuento', e.target.checked ? 'true' : '')} />Solo con gran descuento (≥ 20 %)</label>
        <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[rgb(var(--brand))]" checked={f.solo_ofertas === 'true'} onChange={e => set('solo_ofertas', e.target.checked ? 'true' : '')} />Solo ofertas detectadas</label>
        <button className="btn-ghost w-full" onClick={() => setSp({}, { replace: true })}>Limpiar filtros</button>
      </aside>
      <section aria-live="polite">
        <h1 className="mb-4 text-2xl font-bold tracking-tight">Explorar productos {res && <span className="text-base font-normal text-mute">· {res.length} resultados</span>}</h1>
        {!res ? <Cargando n={6} /> : res.length === 0 ? <Vacio titulo="No encontramos productos" texto="Ajusta los filtros o prueba con otro término de búsqueda." /> :
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{res.map((p, i) => <TarjetaProducto key={p.id} p={p} i={i} />)}</div>}
      </section>
    </div>
  );
}
