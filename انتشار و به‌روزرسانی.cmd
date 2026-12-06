@echo off
setlocal
cd /d "%~dp0"
where pythonw.exe >nul 2>nul
if errorlevel 1 goto console
python -B -c "import tkinter" >nul 2>nul
if errorlevel 1 goto console
start "" pythonw.exe -B "tools\manager.py"
exit /b 0
:console
python -B "tools\manager.py"
if errorlevel 1 pause
