from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List

from app.database import get_db
from app.schemas import AttendanceRecordIn
from app import crud

router = APIRouter(prefix="/api/attendance", tags=["attendance"])


@router.post("")
async def add_attendance_record(
    records: List[AttendanceRecordIn],
    db: AsyncSession = Depends(get_db),
):
    """Manual attendance entry fallback."""
    db_records = [
        {
            "employee_id": r.employee_id,
            "employee_name": r.employee_name or "",
            "workstation": r.workstation,
            "shift_number": r.shift_number,
            "attendance_date": r.attendance_date,
            "absent": r.absent,
        }
        for r in records
    ]

    result = await crud.bulk_insert_absences(db, db_records)
    return {
        "status": "success",
        "inserted": result["inserted"],
        "skipped": result["skipped"],
        "errors": result["errors"],
    }
