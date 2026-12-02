// Inicialización perezosa para entornos serverless (Vercel) y contenedores/PaaS (Render): esquema + ajustes + admin opcional.
import bcrypt from 'bcryptjs';
import { asegurarEsquema, query } from './models/db.js';
import { cargarAjustes } from './services/ajustes.js';

async function asegurarAdminEnv() {
  const correo = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const clave = process.env.ADMIN_PASSWORD;
  if (!correo || !clave || clave.length < 8) return;
  await query(
    `INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, plan, correo_verificado, consentimiento_en)
     VALUES ('Administrador', $1, $2, 'admin', 'premium', TRUE, NOW())
     ON CONFLICT (correo) DO NOTHING`,
    [correo, await bcrypt.hash(clave, 10)]
  );
}

let listo, ultimaCarga = 0;
export function iniciar() {
  listo ??= (async () => { await asegurarEsquema(); await asegurarAdminEnv(); await cargarAjustes(); ultimaCarga = Date.now(); })().catch(e => { listo = undefined; throw e; });
  return listo;
}
/** Antes de cada petición: garantiza el arranque y refresca las integraciones si cambiaron en otra instancia. */
export async function preparar() {
  await iniciar();
  if (Date.now() - ultimaCarga > 60_000) { ultimaCarga = Date.now(); await cargarAjustes().catch(() => {}); }
}
