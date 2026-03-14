from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import date
from typing import List
import calendar

from app.database import get_db
from app.schemas import WorkWeekConfigIn, WorkWeekConfigOut, WorkWeekEntryIn
from app import crud
from app.shift_engine import get_working_dates_for_month

router = APIRouter(prefix="/api/workweek", tags=["workweek"])


@router.get("/config")
async def get_work_week_config(
    year: int = Query(...),
    month: int = Query(..., ge=1, le=12),
    db: AsyncSession = Depends(get_db),
):
    company = await crud.get_company_config(db)
    if not company:
        raise HTTPException(status_code=404, detail="Company not configured")

    configs = await crud.get_work_week_config(db, company.id, year, month)
    return WorkWeekConfigOut(
        year=year,
        month=month,
        weeks=[
            WorkWeekEntryIn(
                week_of_month=c.week_of_month,
                working_days=c.working_days,
                day_pattern=c.day_pattern,
            )
            for c in configs
        ],
    )


@router.post("/config")
async def set_work_week_config(
    data: WorkWeekConfigIn,
    db: AsyncSession = Depends(get_db),
):
    company = await crud.get_company_config(db)
    if not company:
        raise HTTPException(status_code=404, detail="Company not configured")

    weeks_data = [
        {
            "week_of_month": w.week_of_month,
            "working_days": w.working_days,
            "day_pattern": w.day_pattern,
        }
        for w in data.weeks
    ]

    await crud.upsert_work_week_config(db, company.id, data.year, data.month, weeks_data)

    return {
        "status": "saved",
        "year": data.year,
        "month": data.month,
        "weeks_configured": len(weeks_data),
    }


@router.get("/preview")
async def preview_working_dates(
    months: int = Query(default=2, ge=1, le=6),
    db: AsyncSession = Depends(get_db),
):
    company = await crud.get_company_config(db)
    if not company:
        raise HTTPException(status_code=404, detail="Company not configured")

    today = date.today()
    working_dates = []

    for offset in range(months):
        m = today.month + offset
        y = today.year + (m - 1) // 12
        m = ((m - 1) % 12) + 1

        configs = await crud.get_work_week_config(db, company.id, y, m)
        config_dicts = [
            {
                "week_of_month": c.week_of_month,
                "working_days": c.working_days,
                "day_pattern": c.day_pattern,
            }
            for c in configs
        ]

        month_dates = get_working_dates_for_month(y, m, config_dicts)
        working_dates.extend(month_dates)

    return {
        "dates": [d.isoformat() for d in working_dates],
        "total": len(working_dates),
    }
