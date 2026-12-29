@echo off
title StudioWave AI - Link Publico HTTPS (Celular / Qualquer Lugar)
cd /d "%~dp0"

echo ============================================================
echo   StudioWave AI - Abrindo Link Publico HTTPS via Cloudflare
echo ============================================================
echo.

powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3001/api/health -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  echo Iniciando servidor StudioWave AI na porta 3001...
  start "StudioWave AI Server" /min cmd /c "node dist-server/index.js"
  timeout /t 2 /nobreak >nul
)

echo Gerando link HTTPS seguro (abra o link https://...trycloudflare.com no celular):
echo.
call npx.cmd --yes cloudflared tunnel --url http://127.0.0.1:3001
pause
