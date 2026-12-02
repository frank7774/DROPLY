import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { hace } from '../services/format.js';
import { Vacio } from '../components/ui.jsx';

const Estado = ({ ok, texto }) => <span className={`border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] ${ok ? 'border-brand text-brand' : 'border-line text-mute'}`}>{texto}</span>;
const Icono = ({ children }) => <div className="grid h-10 w-10 shrink-0 place-items-center border border-line text-lg">{children}</div>;

function WhatsApp() {
  const { usuario, refrescar } = useAuth(); const toast = useToast();
  const [tel, setTel] = useState(''), [codigo, setCodigo] = useState(''), [demo, setDemo] = useState(''), [pidiendo, setPidiendo] = useState(false);
  const pendiente = usuario.telefono && !usuario.telefono_verificado;
  const enviar = async e => { e.preventDefault(); setPidiendo(true); try { const r = await api.guardarTelefono(tel); setDemo(r.codigo_demo || ''); toast(r.mensaje); await refrescar(); } catch (x) { toast(x.message, 'error'); } finally { setPidiendo(false); } };
  const verificar = async e => { e.preventDefault(); try { const r = await api.verificarTelefono(codigo); toast(r.mensaje); setCodigo(''); setDemo(''); await refrescar(); } catch (x) { toast(x.message, 'error'); } };
  const alternar = async () => { try { await api.canalesPerfil(!usuario.whatsapp_activo); await refrescar(); } catch (x) { toast(x.message, 'error'); } };
  const quitar = async () => { await api.quitarTelefono(); setTel(''); setDemo(''); await refrescar(); toast('Número desvinculado.'); };
  return (
    <div className="card space-y-4 p-5">
      <div className="flex items-start justify-between gap-3"><div className="flex gap-3"><Icono>💬</Icono><div><div className="font-medium">WhatsApp</div><div className="text-sm text-mute">{usuario.telefono ? usuario.telefono : 'Alertas directo a tu celular'}</div></div></div>
        <Estado ok={usuario.telefono_verificado && usuario.whatsapp_activo} texto={usuario.telefono_verificado ? (usuario.whatsapp_activo ? 'Activo' : 'Pausado') : pendiente ? 'Por verificar' : 'No vinculado'} /></div>
      {!usuario.telefono && <form onSubmit={enviar} className="space-y-3"><div><label className="label" htmlFor="tel">Número de celular</label>
        <div className="flex"><span className="grid place-items-center border border-r-0 border-line bg-panel2 px-3 text-sm text-mute">+51</span><input id="tel" required inputMode="tel" autoComplete="tel" className="input" placeholder="987 654 321" value={tel} onChange={e => setTel(e.target.value)} /></div></div>
        <button className="btn-primary w-full" disabled={pidiendo}>{pidiendo ? 'Enviando…' : 'Enviar código por WhatsApp'}</button></form>}
      {pendiente && <form onSubmit={verificar} className="space-y-3"><p className="text-sm text-mute">Escribe el código de 6 dígitos que te enviamos a <b className="text-ink">{usuario.telefono}</b>.</p>
        <input required inputMode="numeric" maxLength={6} pattern="\d{6}" className="input tracking-[0.5em]" placeholder="······" value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, ''))} aria-label="Código de verificación" />
        {demo && <p className="border border-warn/50 px-3 py-2 text-xs text-warn">Modo de pruebas (WhatsApp sin configurar): tu código es <b>{demo}</b>.</p>}
        <div className="flex gap-2"><button className="btn-primary flex-1">Verificar</button><button type="button" className="btn-ghost" onClick={quitar}>Cambiar número</button></div></form>}
      {usuario.telefono_verificado && <div className="flex gap-2"><button className="btn-ghost flex-1" onClick={alternar}>{usuario.whatsapp_activo ? 'Pausar alertas' : 'Reactivar alertas'}</button><button className="btn-danger" onClick={quitar}>Quitar</button></div>}
      <p className="text-xs text-mute">Responde BAJA al mensaje para dejar de recibir alertas por este canal.</p>
    </div>
  );
}
export default function Alertas() {
  const { usuario, refrescar } = useAuth(); const toast = useToast();
  const [lista, setLista] = useState(null), [tg, setTg] = useState(null);
  const cargar = () => api.notificaciones().then(setLista);
  useEffect(() => { cargar(); }, []);
  const vincular = async () => { try { setTg(await api.vincularTelegram()); } catch (e) { toast(e.message, 'error'); } };
  const desvincular = async () => { await api.desvincularTelegram(); await refrescar(); setTg(null); toast('Telegram desvinculado.'); };
  const leer = async () => { await api.leerNotificaciones(); cargar(); };
  const esGmail = /@(gmail|googlemail)\./i.test(usuario.correo);
  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <section className="space-y-4 lg:col-span-5">
        <div><div className="eyebrow mb-2 text-brand">Canales</div><h1 className="text-2xl">Alertas y canales</h1></div>
        <div className="card space-y-2 p-5">
          <div className="flex items-start justify-between gap-3"><div className="flex gap-3"><Icono>✉️</Icono><div><div className="font-medium">{esGmail || usuario.google ? 'Gmail' : 'Correo electrónico'}</div><div className="text-sm text-mute">{usuario.correo}</div></div></div>
            <div className="flex flex-col items-end gap-1"><Estado ok={usuario.correo_verificado} texto={usuario.correo_verificado ? 'Verificado' : 'Sin verificar'} />{usuario.google && <Estado ok texto="Google vinculado" />}</div></div>
          {!usuario.correo_verificado && <p className="text-xs text-warn">Verifica tu correo para recibir alertas y crear seguimientos.</p>}
        </div>
        <WhatsApp />
        <div className="card space-y-3 p-5">
          <div className="flex items-start justify-between gap-3"><div className="flex gap-3"><Icono>✈️</Icono><div><div className="font-medium">Telegram</div><div className="text-sm text-mute">Alertas instantáneas</div></div></div><Estado ok={usuario.telegram_vinculado} texto={usuario.telegram_vinculado ? 'Vinculado' : 'No vinculado'} /></div>
          {usuario.telegram_vinculado ? <button className="btn-danger w-full" onClick={desvincular}>Desvincular Telegram</button> : tg ? (
            <div className="space-y-2 border border-line bg-panel2 p-3 text-sm"><p>1. Abre el enlace y pulsa <b>Iniciar</b> en el bot.</p><a href={tg.enlace} target="_blank" rel="noopener noreferrer" className="btn-primary w-full">Abrir en Telegram ↗</a>
              <p className="text-xs text-mute">Código: <code>{tg.codigo}</code> · luego <button className="underline" onClick={refrescar}>actualiza el estado</button>.</p></div>
          ) : <button className="btn-primary w-full" onClick={vincular}>Vincular con Telegram</button>}
        </div>
        <p className="text-xs text-mute">Plan <b className="text-ink">{usuario.plan}</b>: {usuario.plan === 'premium' ? 'hasta 200 seguimientos y 100 alertas por día.' : 'hasta 20 seguimientos y 10 alertas por día.'}</p>
      </section>
      <section className="lg:col-span-7">
        <div className="mb-4 flex items-center justify-between border-b border-line pb-3"><h2 className="text-xl">Historial de alertas</h2>{lista?.some(n => !n.leida) && <button className="eyebrow text-brand hover:underline" onClick={leer}>Marcar leídas</button>}</div>
        {!lista ? <div className="card h-40 animate-pulse bg-panel2" /> : lista.length === 0 ? <Vacio titulo="Todavía no recibes alertas" texto="Sigue productos y te avisaremos aquí y en tus canales." /> :
          <ul className="space-y-2">{lista.map(n => (
            <li key={n.id} className={`card p-4 ${n.leida ? '' : 'border-ink'}`}><div className="mb-1 flex items-center justify-between text-xs text-mute"><span className="eyebrow">{n.canal}</span><span>{hace(n.enviada_en)}</span></div>
              <p className="whitespace-pre-line text-sm">{n.mensaje}</p></li>))}</ul>}
      </section>
    </div>
  );
}
