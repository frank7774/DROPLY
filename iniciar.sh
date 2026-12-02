#!/usr/bin/env bash
# Un solo comando: instala, compila y abre Droply en http://localhost:4000 (requiere Node 20+). Sin Docker ni PostgreSQL.
set -e
cd "$(dirname "$0")"
(cd frontend && npm install --no-audit --no-fund && npm run build)
cd backend && npm install --no-audit --no-fund && npm run ver
