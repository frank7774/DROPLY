# Imagen única (web + API + tareas): docker build -t droply .  &&  docker run -p 4000:4000 -e DATABASE_URL=... droply
FROM node:22-alpine AS web
WORKDIR /app
COPY frontend/package*.json frontend/
RUN cd frontend && npm install --no-audit --no-fund
COPY frontend frontend
COPY backend/src backend/src
RUN cd frontend && npm run build

FROM node:22-alpine
WORKDIR /app
COPY backend/package*.json backend/
RUN cd backend && npm install --omit=dev --no-audit --no-fund
COPY backend backend
COPY database database
COPY --from=web /app/frontend/dist frontend/dist
ENV NODE_ENV=production PORT=4000 STATIC_DIR=/app/frontend/dist WORKER_EMBEBIDO=true
EXPOSE 4000
CMD ["node", "backend/src/server.js"]
