@echo off
echo ==========================================
echo SafeRoute Project Setup Script
echo ==========================================

echo.
echo [1/4] Setting up Backend...
cd SafeRoute-main/backend
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)
echo Activating virtual environment...
call venv\Scripts\activate
echo Installing Python dependencies...
pip install -r requirements.txt

echo.
echo [2/4] Setting up Frontend...
cd ../frontend
echo Installing Node.js dependencies...
call npm install

echo.
echo [3/4] Setup Complete!
echo.
echo To start the backend:
echo   cd SafeRoute-main/backend
echo   venv\Scripts\activate
echo   uvicorn server:app --reload
echo.
echo To start the frontend:
echo   cd SafeRoute-main/frontend
echo   npm start
echo.
pause
