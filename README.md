# Droply

PWA de monitoreo de precios retail en Perú: guarda el historial de precios (Oechsle, Ripley, Falabella), detecta **liquidaciones reales**, **posibles errores de precio** y **descuentos aparentes**, y avisa por **Telegram** y **correo**. Proyecto del curso *Desarrollo de Aplicaciones Web* · Universidad Continental · 2026.

Stack: React + Vite + Tailwind + Framer Motion + Recharts · Node.js + Express · PostgreSQL · Redis/BullMQ (opcional) · Nodemailer · Telegram Bot API.

## 🚀 Subir a Git y desplegar en Vercel
```bash
git init && git add . && git commit -m "Droply" && git branch -M main
git remote add origin https://github.com/TU_USUARIO/droply.git && git push -u origin main
```
Luego sigue **DEPLOY.md** (crear la base de datos gratis, 4 variables de entorno y *Deploy*). Antes de subir puedes comprobar tu base con
`DATABASE_URL="postgres://…" JWT_SECRET=… CRON_SECRET=… npm run verificar`.

## ▶ La forma más fácil de verlo (un solo comando, con datos reales)
Requisitos: **Node 20+** e internet. No necesitas Docker ni instalar PostgreSQL (se incluye una base embebida).
- **Windows:** doble clic en `iniciar.bat`   ·   **Mac/Linux:** `./iniciar.sh`

Instala, compila, importa productos **reales con descuento y sus fotos** (Oechsle y otras tiendas VTEX; Ripley y Falabella con un adaptador experimental) y abre **http://localhost:4000**.
Si no hay conexión a las tiendas, carga el catálogo de demostración (con ilustraciones en lugar de fotos). Usuarios: `camila@droply.pe` · `admin@droply.pe` · clave `Droply2026!`.
Después de la primera vez basta `cd backend && npm run ver` (los datos se guardan en `backend/.pgdata`; bórrala para reimportar). Con `SOLO_DEMO=1 npm run ver` fuerzas el catálogo demo.

Solo la interfaz con datos simulados: `cd frontend && npm install && npm run dev:demo`.

## Canales de alerta: Gmail, WhatsApp, teléfono, Telegram
Copia `.env.example` a `.env` (raíz o `backend/`) y completa lo que quieras usar; sin credenciales todo funciona en modo simulado (los mensajes se imprimen en consola).
- **Gmail (correo):** `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=tucuenta@gmail.com`, `SMTP_PASS=` *contraseña de aplicación* (requiere verificación en 2 pasos).
- **Continuar con Google:** crea un ID de cliente OAuth (Aplicación web) en Google Cloud, añade `http://localhost:4000` como origen autorizado y pon `GOOGLE_CLIENT_ID`. Los usuarios nuevos deben aceptar el consentimiento (Ley N.º 29733).
- **Teléfono + WhatsApp:** el usuario registra su celular (+51…), recibe un código de 6 dígitos por WhatsApp y lo verifica en *Alertas*; luego puede activar/pausar el canal. Se usa la **WhatsApp Cloud API de Meta** (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`). Para escribir primero a un usuario Meta exige una **plantilla aprobada** (`WHATSAPP_TEMPLATE`, con 1 variable en el cuerpo); si el usuario escribe antes, hay una ventana de 24 h para texto libre. Webhook (verificación y `BAJA`): `GET/POST /api/v1/whatsapp/webhook`.
- **Telegram:** ver abajo.
- **Importar productos reales desde la web:** entra como admin → *Admin → Datos reales → Importar ahora*.

## Agente de IA gratuito (WhatsApp + web)
El asistente responde dudas y, por WhatsApp, avisa de las ofertas de los productos que sigues. **Funciona sin configurar nada** (modo básico: busca en tu catálogo). Para respuestas conversacionales con IA **gratuita**, en *Admin → Integraciones*:
- **Gemini (recomendado):** crea una clave gratis en https://aistudio.google.com/apikey → `IA_PROVEEDOR=gemini`, `IA_API_KEY=…` (modelo por defecto `gemini-2.5-flash`; cámbialo en *IA · modelo* si Google lo renombra).
- **Groq:** clave gratis en https://console.groq.com → `IA_PROVEEDOR=groq`.
- **Ollama (100 % local):** `IA_PROVEEDOR=ollama` (sin clave).
Se usa en: el chat flotante de la web, las respuestas a mensajes de WhatsApp (el usuario escribe → el agente responde con productos reales y enlaces; BAJA/ALTA activa o pausa las alertas) y la explicación en lenguaje claro que acompaña a cada alerta. El agente solo usa datos de tu base y nunca inventa precios.
WhatsApp Cloud API tiene capa gratuita (número de prueba y 1000 conversaciones de servicio al mes).

## Acceso rápido con Google (One Tap)
Con `GOOGLE_CLIENT_ID` (o en *Admin → Integraciones*) aparece el aviso de Google a un clic al entrar a la web, además del botón en Ingresar/Crear cuenta. Los usuarios nuevos aceptan primero el consentimiento de datos.

## Fotos y catálogo completo
La web pide la foto a nuestro servidor y, si falla, usa la URL directa de la tienda; solo si ambas fallan muestra una ilustración. *Admin → Datos reales → Diagnosticar imágenes* muestra cuántos productos tienen foto y por qué falla alguna. La importación completa recorre **todas las categorías** de cada tienda VTEX por mayor descuento (hasta 8 páginas por categoría) y se repite cada día; se omiten precios menores a S/ 10 (`IMPORT_PRECIO_MIN`) y los destacados exigen foto y descuentos razonables (≤ 85 %).

## Despliegue
Ver **DEPLOY.md** (Docker/Render/Railway; el esquema y las tareas arrancan solos).

## Opción A · Todo con Docker
```bash
docker compose up --build            # web + API: http://localhost:4000 (importa productos reales solo)
docker compose exec app node backend/scripts/crear-admin.js tu@correo.pe Clave123 "Tu nombre"
```

## Opción B · Local (sin Docker)
Requisitos: Node 20+ y PostgreSQL 14+.
```bash
createdb droply                                   # o usa tu usuario/BD y ajusta DATABASE_URL
cp .env.example backend/.env                      # export DATABASE_URL=... si no usas dotenv
cd backend  && npm install && npm run db:init && npm run db:seed
npm run dev                                       # API en :4000
npm run worker                                    # (otra terminal) recolector periódico
cd ../frontend && npm install && npm run dev      # web en :5173 (proxy /api → :4000)
```

## Pruebas
```bash
cd backend && npm test          # 11 pruebas unitarias del motor de detección (sin BD)
cd backend && npm run test:api  # 11 pruebas de integración (requiere PostgreSQL; ejecuta el seed antes)
```

## Reglas del informe implementadas
| Regla | Dónde |
|---|---|
| RN01 liquidación real (≥ 15 % bajo la mediana de 30 días) | `backend/src/services/detection.js` |
| RN02 posible error (≥ 50 % y ≥ 40 % bajo otras tiendas) | ídem |
| RN03 descuento aparente (precio inflado 14 días antes) → sin alerta | ídem + `services/motor.js` |
| Doble verificación (caída > 60 %) | `workers/colector.js` |
| RN04 correo verificado para seguir/alertar · RN05 límites por plan | `controllers/usuario.js`, `services/motor.js` |
| RN07 robots.txt y pausa entre solicitudes | `workers/adaptadores.js` |
| RN08 “por confirmar” (> 24 h) · RN09 3 reportes ocultan la oferta | `models/consultas.js`, `controllers/usuario.js` |
| Ley N.º 29733: consentimiento al registrarse | `controllers/auth.js`, `pages/Auth.jsx` |

## Datos REALES (productos con gran descuento e imágenes de las tiendas)
```bash
cd backend && npm run db:init
npm run descubrir -- --probe        # comprueba qué tiendas responden desde tu red (robots.txt + API VTEX)
npm run descubrir                   # importa productos con ≥ 20 % de descuento, con su imagen (--min=30, --tienda=Oechsle)
npm run admin -- tu@correo.pe ClaveSegura123 "Tu nombre"   # crea tu usuario admin
npm run dev  &  npm run worker      # el worker actualiza los precios cada 15 min y el historial se va formando
```
Notas: el historial de 90 días **no existe de golpe**: se acumula con cada ciclo. Mientras tanto la tarjeta muestra “Descuento anunciado · en observación” (precio de lista vs. precio) y el motor confirma liquidación real o descuento aparente cuando hay suficientes capturas. Ejecuta `npm run descubrir` de forma periódica (cron) para sumar nuevas rebajas. Ripley y Falabella no usan la API pública de VTEX: quedan pendientes de un adaptador propio.

## Antes de usarlo con tiendas reales
- `npm run db:seed` carga un catálogo **de demostración** (sin imágenes reales). Para datos reales usa `npm run descubrir`. **Verifica antes** que cada tienda permita el acceso en su `robots.txt` y sus términos de uso.
- Telegram: crea un bot con @BotFather, define `TELEGRAM_BOT_TOKEN`/`TELEGRAM_BOT_USERNAME` y registra el webhook `POST https://TU_DOMINIO/api/v1/telegram/webhook` (con `secret_token` = `TELEGRAM_WEBHOOK_SECRET`).
- Correo: define `SMTP_*`; sin ellos los correos se imprimen en consola.
- Cambia `JWT_SECRET` en producción.
