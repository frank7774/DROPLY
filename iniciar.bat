@echo off
REM Un solo comando: instala, compila y abre Droply en http://localhost:4000 (requiere Node 20+). Sin Docker ni PostgreSQL.
cd /d "%~dp0frontend"
call npm install --no-audit --no-fund || exit /b 1
call npm run build || exit /b 1
cd /d "%~dp0backend"
call npm install --no-audit --no-fund || exit /b 1
call npm run ver
