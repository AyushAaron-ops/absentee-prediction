from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
import os

from app.database import get_db
from app.config import settings

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    db_status = "ok"
    try:
        await db.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"

    model_loaded = (
        os.path.exists(settings.model_path) and
        os.path.exists(settings.feature_columns_path)
    )

    return {
        "status": "ok",
        "database": db_status,
        "model_loaded": model_loaded,
    }


@router.get("/status")
async def status():
    return {"status": "running", "version": "1.0.0"}
