@echo off
chcp 65001 >nul
title Planner UFMG
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado. Instale a versao LTS em https://nodejs.org e rode de novo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Primeira vez: instalando dependencias, pode levar alguns minutos...
  call npm install
  if errorlevel 1 ( echo Falhou o npm install. & pause & exit /b 1 )
)

echo.
echo Abrindo o Planner em http://localhost:5173
echo Para fechar o app, feche esta janela.
echo.
call npm run dev
pause
