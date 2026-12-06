@echo off
setlocal
cd /d "%~dp0"
set "APPW_ENV=%LOCALAPPDATA%\AppwGames\Manager\venv"
if not exist "%APPW_ENV%\Scripts\python.exe" (
  python -m venv "%APPW_ENV%" || goto failed
)
"%APPW_ENV%\Scripts\python.exe" -c "import tkinter,paramiko; from keyring.backends.Windows import WinVaultKeyring" >nul 2>nul
if errorlevel 1 (
  "%APPW_ENV%\Scripts\python.exe" -m pip install -r tools\manager-requirements.txt || goto failed
)
start "" "%APPW_ENV%\Scripts\pythonw.exe" -B tools\manager.py
exit /b 0
:failed
echo Could not prepare the release manager. Check Python and your internet connection.
pause
exit /b 1
