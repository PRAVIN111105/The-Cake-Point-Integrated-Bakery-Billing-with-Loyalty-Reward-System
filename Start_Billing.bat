@echo off

title CAKE POINT SERVER - Do Not Close



echo =====================================================

echo    THE CAKE POINT BILLING SERVER IS STARTING

echo =====================================================

echo.



:: Get the directory where this .bat file is located

cd /d "%~dp0"



:: Check if pandas and openpyxl are installed (required for Excel)

echo Checking dependencies...

python -m pip install fastapi uvicorn pandas openpyxl --quiet



echo.

echo    1. Minimize this window (Do NOT close it).

echo    2. Open index.html in your browser.

echo.

echo =====================================================



:: Run the Python server

python -m uvicorn app:app --reload --host 127.0.0.1 --port 8000



pause