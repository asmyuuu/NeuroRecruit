@echo off
:: NeuroRecruit auto-setup launcher (Windows, two-click run)
:: This file just invokes setup.ps1 with the right execution policy
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup.ps1"
echo.
echo Press any key to close this window...
pause >nul
