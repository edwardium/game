@echo off
cd /d "%~dp0"
python -B tools\manager.py
if errorlevel 1 pause
