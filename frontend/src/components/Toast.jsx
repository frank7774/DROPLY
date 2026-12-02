import { createContext, useCallback, useContext, useState } from 'react';
const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const toast = useCallback((texto, tipo = 'ok') => {
    const id = Math.random(); setItems(x => [...x, { id, texto, tipo }]); setTimeout(() => setItems(x => x.filter(i => i.id !== id)), 4200);
  }, []);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        {items.map(i => (
          <div key={i.id} className={`pointer-events-auto animate-rise rounded-xl border px-4 py-2.5 text-sm shadow-lg backdrop-blur ${i.tipo === 'error' ? 'border-bad/40 bg-panel text-bad' : 'border-brand/40 bg-panel text-ink'}`}>{i.texto}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
