@echo off
title StudioWave AI - Modo Aplicativo
cd /d "%~dp0"

:: Verifica se o servidor local ja esta rodando na porta 3001
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3001/api/health -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  if not exist "dist-server\index.js" (
    echo Preparando build do StudioWave AI...
    call npm.cmd run build
  )
  start "StudioWave AI Server" /min cmd /c "node dist-server/index.js"
  timeout /t 2 /nobreak >nul
)

:: Abre em janela nativa de aplicativo (sem barra de endereco) no Edge ou Chrome
where msedge >nul 2>&1
if %errorlevel%==0 (
  start "" msedge --app=http://localhost:3001 --window-size=1360,860
  exit /b 0
)

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=http://localhost:3001 --window-size=1360,860
  exit /b 0
)

if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=http://localhost:3001 --window-size=1360,860
  exit /b 0
)

start http://localhost:3001
exit /b 0
