// Ilustraciones vectoriales de producto (se muestran cuando aún no hay foto real de la tienda).
const KINDS = [
  ['zapatilla', /zapatill|running|sneaker/], ['tv', /televis|\btv\b|smart tv/], ['laptop', /laptop|notebook|computador/], ['audifonos', /audif|headphone|auricul/],
  ['celular', /celular|smartphone|iphone|redmi|galaxy/], ['refri', /refriger|nevera|frigor/], ['lavadora', /lavadora|secadora/], ['licuadora', /licuadora|batidora/],
  ['freidora', /freidora|air fryer|microondas|horno/], ['bici', /bicicleta|bike/], ['casaca', /casaca|chaqueta|campera|abrigo/], ['jean', /jean|pantal/], ['polo', /polo|camisa|camiseta|lacoste/], ['reloj', /reloj|watch|casio/],
];
export const tipoProducto = (n = '') => KINDS.find(([, re]) => re.test(n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')))?.[0] ?? 'bolsa';
const D = { f: '#2b2723', g: 'rgba(255,255,255,.35)', k: '#0d0b0a', k2: '#e7dfd0' };
const FORMAS = {
  zapatilla: <><path d="M26 132c0-26 20-36 40-38l22-26c16 10 28 20 40 28l36 8c12 3 20 10 20 24v10H26z" fill={D.f} /><path d="M26 138h168v14c0 4-3 6-7 6H33c-4 0-7-2-7-6z" fill={D.k} opacity=".85" /><path d="M88 68l10 14M100 76l10 14M112 84l10 14" stroke={D.k2} strokeWidth="4" strokeLinecap="round" /><path d="M60 126c30-6 60-4 98 8" stroke="currentColor" strokeWidth="9" strokeLinecap="round" fill="none" /></>,
  tv: <><rect x="22" y="40" width="156" height="102" rx="8" fill={D.k} /><rect x="28" y="46" width="144" height="90" rx="4" fill="url(#sc)" /><path d="M28 46l60 90h-30z" fill={D.g} opacity=".25" /><path d="M78 142h44l6 18H72z" fill={D.k2} /><rect x="60" y="158" width="80" height="6" rx="3" fill={D.k} /></>,
  laptop: <><rect x="40" y="48" width="120" height="82" rx="8" fill={D.k} /><rect x="46" y="54" width="108" height="70" rx="3" fill="url(#sc)" /><path d="M24 134h152l-10 18H34z" fill={D.f} /><rect x="82" y="138" width="36" height="5" rx="2.5" fill={D.k2} opacity=".5" /></>,
  audifonos: <><path d="M44 112V96a56 56 0 0 1 112 0v16" fill="none" stroke={D.f} strokeWidth="12" strokeLinecap="round" /><rect x="30" y="102" width="30" height="52" rx="14" fill={D.k} /><rect x="140" y="102" width="30" height="52" rx="14" fill={D.k} /><rect x="36" y="110" width="12" height="36" rx="6" fill="currentColor" /><rect x="152" y="110" width="12" height="36" rx="6" fill="currentColor" /></>,
  celular: <><rect x="66" y="24" width="68" height="148" rx="14" fill={D.k} /><rect x="72" y="32" width="56" height="132" rx="9" fill="url(#sc)" /><rect x="90" y="36" width="20" height="5" rx="2.5" fill={D.k} /><circle cx="112" cy="60" r="7" fill={D.g} opacity=".6" /></>,
  refri: <><rect x="58" y="22" width="84" height="152" rx="10" fill={D.f} /><path d="M58 70h84" stroke={D.k2} strokeWidth="3" opacity=".5" /><rect x="68" y="38" width="5" height="22" rx="2.5" fill="currentColor" /><rect x="68" y="84" width="5" height="40" rx="2.5" fill="currentColor" /><rect x="64" y="28" width="72" height="136" rx="6" fill="none" stroke={D.k2} strokeWidth="2" opacity=".25" /></>,
  lavadora: <><rect x="46" y="28" width="108" height="144" rx="12" fill={D.f} /><circle cx="100" cy="112" r="38" fill={D.k2} /><circle cx="100" cy="112" r="30" fill="url(#sc)" /><path d="M78 108c10-8 14 8 24 0s14 8 22 0" stroke={D.f} strokeWidth="3" fill="none" opacity=".7" /><rect x="58" y="40" width="40" height="8" rx="4" fill={D.k2} opacity=".4" /><circle cx="130" cy="45" r="7" fill="currentColor" /></>,
  licuadora: <><path d="M66 24h68l-10 92H76z" fill={D.g} stroke={D.f} strokeWidth="3" /><path d="M72 70h56l-4 46H76z" fill="currentColor" opacity=".85" /><rect x="60" y="14" width="80" height="12" rx="6" fill={D.k} /><path d="M70 120h60l10 46H60z" fill={D.k} /><circle cx="100" cy="146" r="9" fill="currentColor" /></>,
  freidora: <><rect x="40" y="48" width="120" height="110" rx="26" fill={D.k} /><rect x="52" y="60" width="96" height="48" rx="14" fill="url(#sc)" /><circle cx="100" cy="132" r="12" fill="currentColor" /><rect x="128" y="124" width="22" height="9" rx="4" fill={D.f} opacity=".7" /></>,
  bici: <><circle cx="52" cy="134" r="30" fill="none" stroke={D.f} strokeWidth="7" /><circle cx="150" cy="134" r="30" fill="none" stroke={D.f} strokeWidth="7" /><path d="M52 134l34-56h46l18 56M86 78l30 56M132 78l-8-18h18M86 78l-8-14h-14" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></>,
  casaca: <><path d="M70 36l30 12 30-12 44 26-14 38-22-10v78H62v-78l-22 10-14-38z" fill={D.f} /><path d="M100 48v130" stroke={D.k2} strokeWidth="3" /><rect x="74" y="110" width="24" height="9" rx="4" fill="currentColor" /><rect x="104" y="110" width="24" height="9" rx="4" fill="currentColor" /><path d="M82 38l18 12 18-12" fill="none" stroke={D.k2} strokeWidth="4" /></>,
  jean: <><path d="M62 24h76l8 148h-34l-12-90-12 90H54z" fill={D.f} /><path d="M62 24h76v14H62z" fill={D.k2} opacity=".35" /><path d="M100 38v44" stroke={D.k2} strokeWidth="2.5" opacity=".5" /><circle cx="100" cy="46" r="4" fill="currentColor" /></>,
  polo: <><path d="M64 30l36 10 36-10 40 30-18 30-20-10v70H62V80L42 90 24 60z" fill={D.f} /><path d="M86 32l14 22 14-22" fill="none" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" /><circle cx="100" cy="68" r="3" fill={D.k2} /></>,
  reloj: <><rect x="82" y="14" width="36" height="172" rx="14" fill={D.k} /><circle cx="100" cy="100" r="46" fill={D.f} /><circle cx="100" cy="100" r="40" fill={D.k} /><path d="M100 100V72M100 100l18 10" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /><circle cx="100" cy="100" r="5" fill={D.f} /></>,
  bolsa: <><path d="M44 66h112l-8 104H52z" fill={D.f} /><path d="M72 66V52a28 28 0 0 1 56 0v14" fill="none" stroke={D.f} strokeWidth="8" /><circle cx="100" cy="104" r="22" fill="currentColor" /><text x="100" y="112" textAnchor="middle" fontSize="24" fontWeight="800" fill={D.k}>%</text></>,
};
export default function ProductArt({ nombre, acento = '#b08d57', className = '' }) {
  const k = tipoProducto(nombre); const id = "sc";
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label={nombre} style={{ color: acento }}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#26332e" /><stop offset=".6" stopColor="#0b3b2e" /><stop offset="1" stopColor="#141210" /></linearGradient></defs>
      <ellipse cx="100" cy="176" rx="64" ry="7" fill="#000" opacity=".16" />
      <g transform="translate(0,-4)"><g style={{ '--x': 0 }}>{FORMAS[k] && <g dangerouslySetInnerHTML={undefined}>{FORMAS[k]}</g>}</g></g>
    </svg>
  );
}
