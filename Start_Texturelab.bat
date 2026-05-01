@echo off
title TextureLab Pro Launcher
echo =========================================
echo Starting TextureLab Pro Local Server...
echo =========================================

:: Wait 2 seconds to give the server time to boot, then open the browser
start "" "http://localhost:5173"

:: Start the Vite server
npm run dev