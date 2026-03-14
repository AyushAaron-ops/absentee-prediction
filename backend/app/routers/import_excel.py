import os
import logging
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from sqlalchemy.ext.asyncio import AsyncSession
import aiofiles
import tempfile

from app.database import get_db
from app.schemas import ImportFilePathIn, ImportStatusOut
from app import crud
from app.import_validator import parse_threshold_file, parse_absence_file
from app.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/import", tags=["import"])


async def _save_upload(file: UploadFile) -> str:
    """Save uploaded file to temp location, return path."""
    suffix = os.path.splitext(file.filename)[1] if file.filename else ".xlsx"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        content = await file.read()
        tmp.write(content)
        return tmp.name


@router.post("/thresholds")
async def import_thresholds(
    file: Optional[UploadFile] = File(default=None),
    file_path: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    tmp_path = None
    try:
        if file:
            tmp_path = await _save_upload(file)
            path = tmp_path
        elif file_path:
            if not os.path.exists(file_path):
                raise HTTPException(status_code=400, detail=f"File not found: {file_path}")
            path = file_path
        elif settings.threshold_excel_path:
            path = settings.threshold_excel_path
        else:
            raise HTTPException(status_code=400, detail="No file provided")

        df = parse_threshold_file(path)
        records = df.to_dict("records")

        count = await crud.upsert_station_thresholds(db, records)

        return {
            "status": "success",
            "records_imported": count,
            "stations": [r["station"] for r in records],
            "timestamp": datetime.now().isoformat(),
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Threshold import error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Import failed: {str(e)}")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)


@router.post("/absences")
async def import_absences(
    file: Optional[UploadFile] = File(default=None),
    file_path: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    tmp_path = None
    try:
        if file:
            tmp_path = await _save_upload(file)
            path = tmp_path
        elif file_path:
            if not os.path.exists(file_path):
                raise HTTPException(status_code=400, detail=f"File not found: {file_path}")
            path = file_path
        elif settings.absences_excel_path:
            path = settings.absences_excel_path
        else:
            raise HTTPException(status_code=400, detail="No file provided")

        df = parse_absence_file(path)

        # Build records list for bulk insert
        # Default shift to 1 if no rotation info available
        company = await crud.get_company_config(db)
        rules = []
        cycle_weeks = 1
        ref_monday = None
        if company:
            rules = await crud.get_rotation_rules(db, company.id)
            cycle_weeks = company.shift_cycle_weeks
            ref_monday = company.reference_monday

        from app.shift_engine import compute_shift_from_rotation

        records = []
        for _, row in df.iterrows():
            # Try to infer original shift from employee ID pattern
            emp_id = str(row["employee_id"])
            try:
                emp_num = int(''.join(filter(str.isdigit, emp_id)))
            except Exception:
                emp_num = 1

            # Assign shift based on employee number range
            if company:
                # Distribute employees across shifts evenly
                total_emp = company.total_employees or 200
                per_shift = max(1, total_emp // company.num_shifts)
                original_shift = min(company.num_shifts, (emp_num - 1) // per_shift + 1)
            else:
                original_shift = 1

            # Compute actual shift after rotation
            shift_num = original_shift
            if ref_monday and rules:
                shift_num = compute_shift_from_rotation(
                    row["attendance_date"],
                    original_shift,
                    rules,
                    cycle_weeks,
                    ref_monday,
                )

            records.append({
                "employee_id": row["employee_id"],
                "employee_name": row.get("employee_name", ""),
                "workstation": row["workstation"],
                "shift_number": shift_num,
                "attendance_date": row["attendance_date"],
                "absent": bool(row["absent"]),
            })

        result = await crud.bulk_insert_absences(db, records)

        return {
            "status": "success",
            "total_rows": len(records),
            "inserted": result["inserted"],
            "skipped": result["skipped"],
            "errors": result["errors"],
            "timestamp": datetime.now().isoformat(),
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Absences import error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Import failed: {str(e)}")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)


@router.get("/preview")
async def preview_file(
    file_type: str = Query(..., regex="^(thresholds|absences)$"),
    file_path: str = Query(...),
):
    try:
        if not os.path.exists(file_path):
            raise HTTPException(status_code=400, detail=f"File not found: {file_path}")

        if file_type == "thresholds":
            from app.import_validator import read_excel_file, detect_threshold_columns
            import pandas as pd
            df = read_excel_file(file_path)
            try:
                station_col, threshold_col = detect_threshold_columns(df)
                detected = {"station": station_col, "threshold": threshold_col}
                status = "ok"
            except ValueError as e:
                detected = {}
                status = str(e)
        else:
            from app.import_validator import read_excel_file, detect_absence_columns
            df = read_excel_file(file_path)
            try:
                col_map = detect_absence_columns(df)
                detected = col_map
                status = "ok"
            except ValueError as e:
                detected = {}
                status = str(e)

        preview_rows = df.head(5).fillna("").to_dict("records")
        return {
            "columns": list(df.columns),
            "total_rows": len(df),
            "preview": preview_rows,
            "detected_columns": detected,
            "status": status,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/status", response_model=ImportStatusOut)
async def import_status(db: AsyncSession = Depends(get_db)):
    station_count = await crud.get_station_count(db)
    absence_count = await crud.get_absence_count(db)
    model_trained = (
        os.path.exists(settings.model_path) and
        os.path.exists(settings.feature_columns_path)
    )

    return ImportStatusOut(
        thresholds_loaded=station_count > 0,
        absences_loaded=absence_count > 0,
        total_absence_records=absence_count,
        total_stations=station_count,
        model_trained=model_trained,
        model_path=settings.model_path if model_trained else None,
    )
