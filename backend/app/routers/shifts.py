from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import date, timedelta
from typing import List

from app.database import get_db
from app import crud
from app.shift_engine import get_all_shifts_for_date_range, get_week_in_cycle

router = APIRouter(prefix="/api/shifts", tags=["shifts"])


@router.get("")
async def get_shifts(db: AsyncSession = Depends(get_db)):
    company = await crud.get_company_config(db)
    if not company:
        raise HTTPException(status_code=404, detail="Company not configured")

    shifts = await crud.get_shifts(db, company.id)
    rules = await crud.get_rotation_rules(db, company.id)

    return {
        "shifts": [
            {
                "shift_number": s.shift_number,
                "shift_name": s.shift_name,
                "start_time": s.start_time.strftime("%H:%M"),
                "end_time": s.end_time.strftime("%H:%M"),
                "headcount": s.headcount,
            }
            for s in shifts
        ],
        "rotation_rules": rules,
        "shift_cycle_weeks": company.shift_cycle_weeks,
        "reference_monday": company.reference_monday.isoformat(),
    }


@router.post("/preview-rotation")
async def preview_rotation(
    days: int = Query(default=30, ge=1, le=90),
    db: AsyncSession = Depends(get_db),
):
    company = await crud.get_company_config(db)
    if not company:
        raise HTTPException(status_code=404, detail="Company not configured")

    shifts = await crud.get_shifts(db, company.id)
    rules = await crud.get_rotation_rules(db, company.id)
    shift_lookup = {s.shift_number: s.shift_name for s in shifts}

    today = date.today()
    end = today + timedelta(days=days - 1)

    rotation = get_all_shifts_for_date_range(
        today, end, rules, company.shift_cycle_weeks,
        company.num_shifts, company.reference_monday
    )

    rows = []
    for d, day_map in sorted(rotation.items()):
        row = {
            "date": d.isoformat(),
            "week_in_cycle": get_week_in_cycle(d, company.shift_cycle_weeks, company.reference_monday),
        }
        for orig, actual in day_map.items():
            orig_name = shift_lookup.get(orig, f"Shift {orig}")
            actual_name = shift_lookup.get(actual, f"Shift {actual}")
            row[f"shift_{orig}_workforce_works"] = actual_name
        rows.append(row)

    return {"preview": rows, "total_days": len(rows)}
