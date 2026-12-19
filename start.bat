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
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /R /C:"IPv4.*192\.168\." /C:"IPv4.*10\."') do (
  for /f "tokens=1" %%b in ("%%a") do echo Telefondan kirish uchun: http://%%b:3000
)
echo.
call npm start
pause
