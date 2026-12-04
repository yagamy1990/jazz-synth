@echo off
rem Сборка VST3-плагина Jazz Lesson Synth (Windows x64, нужен Visual Studio 2022 Build Tools)
setlocal
set VSLANG=1033
call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat" >nul || exit /b 1
set CMAKE=%~dp0_deps\cmake-4.5.1-windows-x86_64\bin\cmake.exe
if not exist "%~dp0build\CMakeCache.txt" (
  "%CMAKE%" -S "%~dp0." -B "%~dp0build" -G "Visual Studio 17 2022" -A x64 || exit /b 1
)
"%CMAKE%" --build "%~dp0build" --config Release --parallel --target %1 || exit /b 1
