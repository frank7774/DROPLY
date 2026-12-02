import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, guardarToken, hayToken } from '../services/api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(hayToken());
  const refrescar = useCallback(async () => {
    if (!hayToken()) { setUsuario(null); setCargando(false); return; }
    try { setUsuario(await api.me()); } catch { guardarToken(null); setUsuario(null); } finally { setCargando(false); }
  }, []);
  useEffect(() => { refrescar(); }, [refrescar]);
  const login = async (correo, contrasena) => { const r = await api.login(correo, contrasena); guardarToken(r.token); setUsuario(r.usuario); return r.usuario; };
  const entrar = r => { guardarToken(r.token); setUsuario(r.usuario); return r.usuario; };
  const logout = () => { guardarToken(null); setUsuario(null); };
  return <Ctx.Provider value={{ usuario, cargando, login, entrar, logout, refrescar }}>{children}</Ctx.Provider>;
}
