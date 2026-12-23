@echo off
cd /d "%~dp0"
start "" http://127.0.0.1:5010
".venv\Scripts\python.exe" local.py
if errorlevel 1 pause
