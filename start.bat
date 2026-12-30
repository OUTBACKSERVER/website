@echo off
cd /d "%~dp0"
:loop
if exist .next\BUILD_ID (
  echo Starting production server...
  call npm start
) else (
  echo No build found - starting dev server...
  call npm run dev
)
echo.
echo Server stopped - restarting in 5 seconds...
timeout /t 5 /nobreak >nul
goto loop
