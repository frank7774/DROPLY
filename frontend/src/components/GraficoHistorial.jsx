import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fechaCorta, sol } from '../services/format.js';

function Tip({ active, payload }) {
  if (!active || !payload?.length) return null; const d = payload[0].payload;
  return <div className="rounded-xl border border-line bg-panel px-3 py-2 text-xs shadow-xl"><div className="text-mute">{new Date(d.fecha).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' })}</div><div className="text-base font-bold tabular-nums">{sol(d.precio)}</div></div>;
}
export default function GraficoHistorial({ datos, mediana, minimo }) {
  if (!datos?.length) return <div className="grid h-72 place-items-center text-sm text-mute">Sin historial todavía.</div>;
  const precios = datos.map(d => d.precio); const lo = Math.min(...precios, minimo ?? Infinity), hi = Math.max(...precios);
  const pad = (hi - lo) * 0.12 || 5;
  return (
    <div className="h-72 w-full" role="img" aria-label="Gráfico del historial de precios de los últimos 90 días">
      <ResponsiveContainer>
        <AreaChart data={datos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--brand-hex)" stopOpacity=".35" /><stop offset="100%" stopColor="var(--brand-hex)" stopOpacity="0" /></linearGradient></defs>
          <CartesianGrid stroke="var(--line-hex)" strokeDasharray="3 6" vertical={false} />
          <XAxis dataKey="fecha" tickFormatter={fechaCorta} tick={{ fill: 'var(--mute-hex)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={36} />
          <YAxis domain={[Math.floor(lo - pad), Math.ceil(hi + pad)]} tickFormatter={v => `S/ ${Math.round(v)}`} tick={{ fill: 'var(--mute-hex)', fontSize: 11 }} tickLine={false} axisLine={false} width={64} />
          <Tooltip content={<Tip />} cursor={{ stroke: 'var(--mute-hex)', strokeDasharray: '3 3' }} />
          {mediana && <ReferenceLine y={mediana} stroke="var(--mute-hex)" strokeDasharray="5 5" label={{ value: 'Mediana 30 d', fill: 'var(--mute-hex)', fontSize: 11, position: 'insideTopRight' }} />}
          <Area type="monotone" dataKey="precio" stroke="var(--brand-hex)" strokeWidth={2.2} fill="url(#g)" dot={false} activeDot={{ r: 5 }} isAnimationActive />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
