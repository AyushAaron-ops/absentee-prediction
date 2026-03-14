import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.database import create_tables
from app.routers import (
    health, company, shifts, workweek,
    import_excel, attendance, predict,
    dashboard, download, model,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting up — creating tables if needed…")
    await create_tables()
    logger.info("Tables ready.")
    yield
    logger.info("Shutting down.")


app = FastAPI(
    title="Absenteeism Prediction API",
    version="1.0.0",
    description="Predict workstation-level absenteeism across shifts",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Global error handler ─────────────────────────────────────────────────────

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    from datetime import datetime
    logger.error(f"Unhandled exception on {request.url}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "error": type(exc).__name__,
            "detail": str(exc),
            "timestamp": datetime.now().isoformat(),
        },
    )


# ── Register routers ─────────────────────────────────────────────────────────

app.include_router(health.router)
app.include_router(company.router)
app.include_router(shifts.router)
app.include_router(workweek.router)
app.include_router(import_excel.router)
app.include_router(attendance.router)
app.include_router(predict.router)
app.include_router(dashboard.router)
app.include_router(download.router)
app.include_router(model.router)


@app.get("/")
async def root():
    return {"message": "Absenteeism Prediction API", "docs": "/docs"}
