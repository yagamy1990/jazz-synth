@echo off
rem Starts a tiny local web server and opens the jazz lessons in the browser.
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  start "JazzLesson server" /min python -m http.server 8765 --bind 127.0.0.1
  timeout /t 1 /nobreak >nul
  start "" "http://localhost:8765/"
) else (
  start "" "%~dp0index.html"
)
