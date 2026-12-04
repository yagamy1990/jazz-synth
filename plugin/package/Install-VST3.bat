@echo off
chcp 65001 >nul
rem Копирует плагин в стандартную папку VST3 (нужны права администратора)
net session >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -Verb RunAs -FilePath '%~f0'"
  exit /b
)
set "DST=%CommonProgramFiles%\VST3"
if not exist "%DST%" mkdir "%DST%"
xcopy /E /I /Y "%~dp0Jazz Lesson Synth.vst3" "%DST%\Jazz Lesson Synth.vst3\" >nul
if errorlevel 1 (
  echo Не получилось скопировать. Закрой FL Studio и запусти этот файл ещё раз.
) else (
  echo Готово: плагин лежит в "%DST%\Jazz Lesson Synth.vst3".
  echo Теперь в FL Studio: Options - Manage plugins - Find installed plugins.
)
pause
