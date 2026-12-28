@echo off
title Bamyan
cd /d "%~dp0"
bamyan.exe
if not errorlevel 1 exit /b
echo.
echo Trying the spare way ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0spare.ps1"
pause
