import { useEffect, useRef } from 'react';
import { useInView } from 'framer-motion';

function prng(s) { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const N = 120, MED = 100, UMBRAL = 85;
const SERIE = (() => { const r = prng(11); return Array.from({ length: N }, (_, i) => (i < 111 ? 100 + Math.sin(i / 6.5) * 3.2 + (r() - 0.5) * 4.2 : i === 111 ? 90 : 72 + (r() - 0.5) * 1.6)); })();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = t => 1 - Math.pow(1 - t, 3);

/** Escena en canvas: el historial de precios se dibuja según el progreso del scroll (0 → 1). */
export default function PriceScene({ progress, className = '' }) {
  const ref = useRef(null); const visible = useInView(ref, { margin: '200px' }); const vis = useRef(false); vis.current = visible;
  useEffect(() => {
    const cv = ref.current, ctx = cv.getContext('2d'); let w = 0, h = 0, raf;
    const ajustar = () => { const d = Math.min(window.devicePixelRatio || 1, 2), r = cv.getBoundingClientRect(); w = r.width; h = r.height; cv.width = w * d; cv.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    const ro = new ResizeObserver(ajustar); ro.observe(cv); ajustar();
    const X = i => 56 + (i / (N - 1)) * (w - 112), Y = v => 40 + (1 - (v - 62) / (112 - 62)) * (h - 96);
    function dibujar(p, t) {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(138,146,160,.12)'; ctx.lineWidth = 1; ctx.font = '500 11px Inter, system-ui, sans-serif'; ctx.fillStyle = 'rgba(138,146,160,.8)';
      [70, 85, 100, 110].forEach(v => { ctx.beginPath(); ctx.moveTo(56, Y(v)); ctx.lineTo(w - 56, Y(v)); ctx.stroke(); });
      ctx.textAlign = 'left'; ctx.fillText('90 días atrás', 56, h - 22); ctx.textAlign = 'right'; ctx.fillText('hoy', w - 56, h - 22);
      // zona de liquidación (RN01)
      const aBanda = suave(0.34, 0.5, p);
      if (aBanda > 0) { ctx.fillStyle = `rgba(214,183,120,${0.07 * aBanda})`; ctx.fillRect(56, Y(UMBRAL), w - 112, Y(62) - Y(UMBRAL));
        ctx.setLineDash([6, 6]); ctx.strokeStyle = `rgba(214,183,120,${0.6 * aBanda})`; ctx.beginPath(); ctx.moveTo(56, Y(UMBRAL)); ctx.lineTo(w - 56, Y(UMBRAL)); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = `rgba(214,183,120,${aBanda})`; ctx.textAlign = 'left'; ctx.fillText('−15 % · zona de liquidación', 64, Y(UMBRAL) + 16); }
      // mediana
      const aMed = suave(0.2, 0.36, p);
      if (aMed > 0) { ctx.setLineDash([2, 6]); ctx.strokeStyle = `rgba(245,242,236,${0.55 * aMed})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(56, Y(MED)); ctx.lineTo(56 + (w - 112) * aMed, Y(MED)); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = `rgba(245,242,236,${aMed})`; ctx.textAlign = 'left'; ctx.fillText('Mediana 30 d · S/ 100', 64, Y(MED) - 8); }
      // línea de precio
      const f = ease(clamp(p / 0.62)), fin = f * (N - 1), i0 = Math.floor(fin);
      if (fin > 0.01) {
        const pts = []; for (let i = 0; i <= i0; i++) pts.push([X(i), Y(SERIE[i])]);
        if (i0 < N - 1) { const k = fin - i0; pts.push([X(i0) + (X(i0 + 1) - X(i0)) * k, Y(SERIE[i0]) + (Y(SERIE[i0 + 1]) - Y(SERIE[i0])) * k]); }
        const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#d6b778'); g.addColorStop(1, '#f5f2ec');
        ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        const [lx, ly] = pts[pts.length - 1];
        ctx.shadowColor = 'rgba(214,183,120,.55)'; ctx.shadowBlur = 18; ctx.strokeStyle = g; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke(); ctx.shadowBlur = 0;
        ctx.lineTo(lx, Y(62)); ctx.lineTo(pts[0][0], Y(62)); ctx.closePath(); const fg = ctx.createLinearGradient(0, 0, 0, h); fg.addColorStop(0, 'rgba(214,183,120,.22)'); fg.addColorStop(1, 'rgba(214,183,120,0)'); ctx.fillStyle = fg; ctx.fill();
        // cabeza pulsante
        const pulso = (t / 1100) % 1; ctx.beginPath(); ctx.arc(lx, ly, 5, 0, 7); ctx.fillStyle = '#f5f2ec'; ctx.fill();
        ctx.beginPath(); ctx.arc(lx, ly, 5 + pulso * 16, 0, 7); ctx.strokeStyle = `rgba(214,183,120,${0.6 * (1 - pulso)})`; ctx.lineWidth = 1.5; ctx.stroke();
        // caída detectada
        if (p > 0.6) { const a = suave(0.6, 0.68, p); ctx.save(); ctx.globalAlpha = a; const bx = Math.min(lx - 150, w - 230), by = ly - 56 - (1 - a) * 12;
          ctx.fillStyle = 'rgba(14,16,28,.94)'; ctx.strokeStyle = 'rgba(214,183,120,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(bx, by, 176, 40, 12); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#d6b778'; ctx.font = '700 13px Inter, system-ui'; ctx.textAlign = 'left'; ctx.fillText('Liquidación real', bx + 14, by + 18); ctx.fillStyle = '#f5f2ec'; ctx.font = '500 12px Inter, system-ui'; ctx.fillText('S/ 72 · −28 % vs. mediana', bx + 14, by + 33); ctx.restore(); }
        // doble verificación
        if (p > 0.78) { const a = suave(0.78, 0.86, p), x2 = lx + 26 * a; ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(Math.min(x2, w - 40), ly, 9, 0, 7); ctx.fillStyle = '#d6b778'; ctx.fill();
          ctx.strokeStyle = '#0a0908'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); const cx = Math.min(x2, w - 40); ctx.moveTo(cx - 3.5, ly); ctx.lineTo(cx - 1, ly + 3); ctx.lineTo(cx + 4, ly - 3); ctx.stroke(); ctx.restore(); }
      }
    }
    const bucle = t => { if (vis.current) dibujar(progress.get(), t); raf = requestAnimationFrame(bucle); };
    raf = requestAnimationFrame(bucle);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [progress]);
  return <canvas ref={ref} className={`block h-full w-full ${className}`} role="img" aria-label="Animación: el historial de precios de un producto, su mediana y una caída que se confirma como liquidación real" />;
}
