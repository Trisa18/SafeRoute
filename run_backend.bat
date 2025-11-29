@echo off
cd SafeRoute-main/backend
call venv\Scripts\activate
uvicorn server:app --reload
pause
