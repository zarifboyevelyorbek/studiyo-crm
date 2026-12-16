@echo off
title Studiya CRM
cd /d "%~dp0"

:wait
docker info >nul 2>&1
if errorlevel 1 (
  echo Docker Desktop kutilmoqda...
  timeout /t 5 /nobreak >nul
  goto wait
)

echo Baza ishga tushirilmoqda...
docker start studio-crm-db
timeout /t 6 /nobreak >nul

echo.
echo Studiya CRM ishga tushmoqda. Bu oynani yopmang.
echo Telefondan kirish uchun: http://KOMPYUTER-IP:3000
echo.
call npm start
pause
