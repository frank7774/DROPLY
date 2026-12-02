import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// Carga opcional de un archivo .env (backend/.env o el de la raíz del proyecto) sin pisar variables ya definidas.
const aqui = path.dirname(fileURLToPath(import.meta.url));
for (const f of [path.resolve(aqui, '../../.env'), path.resolve(aqui, '../../../.env')]) {
  if (!fs.existsSync(f)) continue;
  for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (m && !l.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/\s+#.*$/, '').replace(/^['"]|['"]$/g, ''); }
}
const e = process.env;
export const config = {
  env: e.NODE_ENV || 'development',
  port: Number(e.PORT || 4000),
  serverless: !!e.VERCEL,
  cronSecret: e.CRON_SECRET || '',
  databaseUrl: e.DATABASE_URL || 'postgres://droply:droply@localhost:5432/droply',
  redisUrl: e.REDIS_URL || '',
  jwtSecret: e.JWT_SECRET || 'cambia-este-secreto-en-produccion',
  jwtPorDefecto: !e.JWT_SECRET,
  jwtExpira: e.JWT_EXPIRA || '7d',
  webUrl: e.WEB_URL || e.RENDER_EXTERNAL_URL || (e.VERCEL_PROJECT_PRODUCTION_URL ? `https://${e.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5173'),
  google: { clientId: e.GOOGLE_CLIENT_ID || '' },
  ia: { proveedor: e.IA_PROVEEDOR || 'gemini', apiKey: e.IA_API_KEY || '', modelo: e.IA_MODELO || '', url: e.IA_URL || '' },
  importar: { precioMin: Number(e.IMPORT_PRECIO_MIN || 10), descuentoMin: Number(e.IMPORT_DESCUENTO_MIN || 20) },
  whatsapp: { token: e.WHATSAPP_TOKEN || '', phoneId: e.WHATSAPP_PHONE_ID || '', plantilla: e.WHATSAPP_TEMPLATE || '', idioma: e.WHATSAPP_TEMPLATE_LANG || 'es', verifyToken: e.WHATSAPP_VERIFY_TOKEN || 'droply-verify', numero: e.WHATSAPP_NUMERO || '' },
  smtp: { host: e.SMTP_HOST || '', port: Number(e.SMTP_PORT || 587), user: e.SMTP_USER || '', pass: e.SMTP_PASS || '', from: e.SMTP_FROM || 'Droply <alertas@droply.local>' },
  telegram: { token: e.TELEGRAM_BOT_TOKEN || '', usuario: e.TELEGRAM_BOT_USERNAME || 'DroplyBot', secreto: e.TELEGRAM_WEBHOOK_SECRET || '' },
  worker: { cada: Number(e.WORKER_CADA_MINUTOS || 15), esperaVerificacionMs: Number(e.ESPERA_VERIFICACION_MS || (e.VERCEL ? 3000 : 60000)), userAgent: e.WORKER_USER_AGENT || 'DroplyBot/1.0 (+proyecto academico)', pausaMs: Number(e.WORKER_PAUSA_MS || (e.VERCEL ? 600 : 1500)) },
};
