# Absenteeism Prediction Tool

Internal tool for predicting workstation-level absenteeism across shifts using XGBoost ML.

## Prerequisites

| Tool | Version |
|------|---------|
| Python | 3.11+ |
| Node.js | 18+ |
| PostgreSQL | 14+ |

---

## Setup (Windows — VS Code Terminal)

### 1. Create PostgreSQL database

Open pgAdmin or `psql` and run:
```sql
CREATE USER absentee_user WITH PASSWORD 'your_password';
CREATE DATABASE absentee_db OWNER absentee_user;
```

### 2. Backend

```bat
cd backend
setup.bat
```

Then edit `.env` with your PostgreSQL credentials:
```
DATABASE_URL=postgresql+asyncpg://absentee_user:your_password@localhost:5432/absentee_db
```

Run migrations and start the server:
```bat
venv\Scripts\activate
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend

```bat
cd frontend
npm install
npm run dev
```

Opens at **http://localhost:5173**

### 4. Generate trial data (optional)

```bat
cd trial-datasets
python generate_trial_data.py
```

---

## Setup (Mac / Linux)

```bash
# Backend
cd backend
chmod +x setup.sh && ./setup.sh
# Edit .env with your DB credentials
source venv/bin/activate
alembic upgrade head
uvicorn app.main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

---

## First Run

1. Open **http://localhost:5173**
2. Complete the **5-step setup wizard**:
   - Company info & reference date
   - Define shifts (name, time, headcount)
   - Configure rotation matrix
   - Set working-day patterns per month
   - Upload Excel files and train model
3. Wait ~30 seconds for model training
4. View your dashboard

---

## Every Subsequent Run

```bat
# Terminal 1 — Backend
cd backend
venv\Scripts\activate
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend
npm run dev
```

---

## API Documentation

Interactive Swagger UI: **http://localhost:8000/docs**

---

## Project Structure

```
absentee-prediction/
├── backend/
│   ├── app/
│   │   ├── main.py              FastAPI app entry point
│   │   ├── models.py            SQLAlchemy ORM models (6 tables)
│   │   ├── schemas.py           Pydantic request/response schemas
│   │   ├── crud.py              All database queries
│   │   ├── shift_engine.py      Rotation math (no DB imports)
│   │   ├── import_validator.py  Flexible Excel column detection
│   │   ├── prediction_service.py XGBoost training + prediction
│   │   └── routers/             One file per endpoint group
│   ├── alembic/                 DB migrations
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── pages/               SetupWizard, Dashboard, ImportData, Settings
│       ├── components/          Layout, onboarding, dashboard, shared
│       ├── api/                 Axios API clients
│       ├── hooks/               React Query hooks
│       ├── store/               Zustand state
│       └── types/               TypeScript types
└── trial-datasets/
    ├── generate_trial_data.py   Creates sample Excel files
    └── README_datasets.md       Column format guide
```

---

## Key Features

- **Flexible Excel import** — accepts any column naming convention
- **XGBoost ML model** — trained on historical absence patterns
- **Shift rotation** — configurable rotation matrix, auto-Latin-square fill
- **Working day config** — per-week, per-month day patterns (Mon–Thu / Mon–Fri / Mon–Sat / Mon–Sun)
- **Dark industrial UI** — heatmap, KPI cards, trend charts, critical station table
- **Excel export** — download critical stations with severity color coding
- **Idempotent imports** — re-uploading the same file is always safe
- **Async model training** — non-blocking background training with status polling
