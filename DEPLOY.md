# Despliegue en Vercel (recomendado) y alternativas

Droply = **frontend (Vite/React)** servido como estático + **API (Express)** como función serverless en `/api/*` + **PostgreSQL externo**. El esquema de la base se crea solo en la primera petición.

## 1) Base de datos (gratis)
Crea un PostgreSQL y copia la cadena de conexión (usa la **versión con pooler** si existe):
- **Neon** (Vercel → *Storage* → *Neon*; inyecta `DATABASE_URL`/`POSTGRES_URL`), o
- **Supabase** (Project Settings → Database → Connection string → *Transaction pooler*).

## 2) Subir a Git y conectar con Vercel
1. `git init && git add . && git commit -m "Droply" && git remote add origin <tu-repo> && git push -u origin main`
2. En Vercel: **Add New → Project** → importa el repositorio. **No cambies nada**: `vercel.json` ya define build, salida y rutas (Framework Preset: *Other*; Root Directory: la raíz del repo).
3. Antes de *Deploy*, en **Environment Variables** añade:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | la cadena de conexión del paso 1 |
| `JWT_SECRET` | un texto largo y aleatorio (≥ 32 caracteres) |
| `WEB_URL` | tu URL final, p. ej. `https://droply.vercel.app` |
| `CRON_SECRET` | otro texto aleatorio (protege las tareas programadas) |

   Opcionales (también se pueden poner después desde **Admin → Integraciones**, sin redeploy): `GOOGLE_CLIENT_ID`, `IA_API_KEY` (Gemini/Groq gratis), `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `SMTP_*` (Gmail), `TELEGRAM_BOT_TOKEN`.
4. **Deploy**. Comprueba `https://TU_APP.vercel.app/api/v1/salud` → `{"ok":true}`.

## 3) Primer uso
1. Crea tu usuario administrador: en tu computadora, con `DATABASE_URL` apuntando a la base de producción:
   `cd backend && npm install && DATABASE_URL="…" npm run admin -- tu@correo.pe TuClaveSegura "Tu nombre"`
2. Entra a la web → **Admin → Datos reales → Importar ahora**. En Vercel cada pulsación procesa un lote de ~50 s; repite unas veces (o espera a las tareas programadas) hasta cargar todo el catálogo.
3. **Admin → Datos reales → Diagnosticar imágenes** confirma que las fotos se descargan.

## Tareas programadas
- `vercel.json` registra 2 crons **diarios** (importación y refresco de precios), compatibles con el plan Hobby.
- Para refrescar **cada 15 min** gratis: el workflow `.github/workflows/cron.yml` llama a la API. Añade en GitHub → *Settings → Secrets → Actions*: `APP_URL` y `CRON_SECRET` (mismo valor que en Vercel).
- Cuentas Pro: puedes cambiar los `schedule` de `vercel.json` a cada 15 minutos.

## Después de desplegar
- **Google (login rápido):** en Google Cloud → Credenciales → ID de cliente OAuth (Aplicación web) → *Orígenes autorizados de JavaScript*: `https://TU_APP.vercel.app`. Pega el ID en Admin → Integraciones.
- **WhatsApp:** Meta for Developers → webhook `https://TU_APP.vercel.app/api/v1/whatsapp/webhook`, *verify token* = el de Integraciones, suscríbete a `messages`.
- **Telegram:** `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://TU_APP.vercel.app/api/v1/telegram/webhook`.
- **Gmail:** `smtp.gmail.com`, puerto `465`, usuario = tu Gmail, contraseña = *contraseña de aplicación*.

## Límites del plan gratuito (importante)
- Las funciones duran como máximo 60 s: por eso la importación y los precios trabajan **por lotes con cursor**.
- Si ves productos “por confirmar”, es que su último precio tiene más de 24 h: ejecuta el refresco de precios.
- Respeta siempre `robots.txt` y los términos de cada tienda.

## Alternativa recomendada: Render Blueprint (`render.yaml`) — Base de datos + Backend + Frontend en un solo lugar
El archivo `render.yaml` en la raíz despliega automáticamente en Render:
1. **Base de datos PostgreSQL (`droply-db`)** + **Servicio Web unificado (`droply`)** que compila el frontend React/PWA (`frontend/dist`), ejecuta la API Express (`/api/v1/*`) y activa `WORKER_EMBEBIDO=true` (refresco de precios cada 15 min e importación diaria sin límite de 60 s).
2. Sube el código a GitHub (**sin `.env`**, ya excluido en `.gitignore`).
3. En Render: **New + → Blueprint** → selecciona tu repositorio. Si deseas crear tu usuario administrador automáticamente al arrancar (útil en el plan Free sin consola), completa `ADMIN_EMAIL` y `ADMIN_PASSWORD` cuando Render te pida las variables `sync: false`.
4. Las credenciales de **Google OAuth, WhatsApp, Telegram, Gmail e IA** se pueden agregar en **Render → Environment** o directamente en la web desde **Admin → Integraciones** sin volver a desplegar.

## Alternativa: Docker / Local (un solo proceso)
`docker build -t droply .` o `docker compose up --build` (usa el `Dockerfile` de la raíz). Con `WORKER_EMBEBIDO=true` las tareas corren dentro del proceso (precios cada 15 min e importación diaria completa).
