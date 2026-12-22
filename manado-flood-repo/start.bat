@echo off
cd /d "%~dp0"
start "Back end" cmd /k python -m uvicorn main:app --app-dir backend --reload
start "Front end" cmd /k "cd frontend && npm run dev"
timeout /t 5 >nul
start http://localhost:5173