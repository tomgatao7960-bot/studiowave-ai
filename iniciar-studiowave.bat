@echo off
title StudioWave AI - Estudio Musical
cd /d "%~dp0"

echo =======================================================
echo   StudioWave AI - Iniciando Estudio Musical Local...
echo =======================================================
echo.

if not exist "node_modules" (
  echo [1/2] Instalando dependencias pela primeira vez...
  call npm.cmd install
  if errorlevel 1 (
    echo Erro ao instalar dependencias. Verifique se o Node.js esta instalado.
    pause
    exit /b 1
  )
)

echo [2/2] Abrindo navegador em http://localhost:5173 ...
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:5173"

call npm.cmd run dev
pause
