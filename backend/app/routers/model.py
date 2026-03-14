import asyncio
import logging
import os
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db, async_session_factory
from app import crud
from app.config import settings
from app.prediction_service import train_model

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/model", tags=["model"])

# In-memory training state
_training_state = {
    "status": "idle",       # idle | training | done | error
    "job_id": None,
    "last_trained": None,
    "training_rows": None,
    "error": None,
}


async def _run_training():
    """Background task: load data and train model."""
    _training_state["status"] = "training"
    _training_state["error"] = None
    try:
        async with async_session_factory() as db:
            records = await crud.get_absences_for_training(db)

        if not records:
            _training_state["status"] = "error"
            _training_state["error"] = "No training data found. Import absence records first."
            return

        # Run CPU-bound training in thread pool
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(
            None,
            lambda: train_model(records, settings.model_path, settings.feature_columns_path),
        )

        _training_state["status"] = "done" if result.get("trained") else "done_fallback"
        _training_state["training_rows"] = result.get("training_rows", 0)
        _training_state["last_trained"] = datetime.now().isoformat()
        _training_state["error"] = result.get("message") if not result.get("trained") else None
        logger.info(f"Training complete: {result}")

    except Exception as e:
        logger.error(f"Training failed: {e}", exc_info=True)
        _training_state["status"] = "error"
        _training_state["error"] = str(e)


@router.post("/retrain")
async def retrain_model(
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    if _training_state["status"] == "training":
        raise HTTPException(status_code=409, detail="Training already in progress")

    job_id = str(uuid.uuid4())[:8]
    _training_state["job_id"] = job_id
    _training_state["status"] = "training"

    background_tasks.add_task(_run_training)

    return {"status": "training_started", "job_id": job_id}


@router.get("/status")
async def model_status():
    model_exists = (
        os.path.exists(settings.model_path) and
        os.path.exists(settings.feature_columns_path)
    )

    return {
        "trained": model_exists,
        "model_path": settings.model_path if model_exists else None,
        "feature_columns_path": settings.feature_columns_path if model_exists else None,
        "training_rows": _training_state.get("training_rows"),
        "last_trained": _training_state.get("last_trained"),
        "status": _training_state["status"],
        "job_id": _training_state.get("job_id"),
        "error": _training_state.get("error"),
    }
