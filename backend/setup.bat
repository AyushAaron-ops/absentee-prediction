@echo off
echo Setting up Absentee Prediction backend...
python -m venv venv
call venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
copy .env.example .env
echo.
echo ============================================================
echo  Setup complete!
echo ============================================================
echo.
echo Next steps:
echo   1. Edit .env with your PostgreSQL credentials
echo   2. Run: alembic upgrade head
echo   3. Run: uvicorn app.main:app --reload --port 8000
echo.
pause
