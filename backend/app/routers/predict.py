import logging
from datetime import date, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app import crud
from app.config import settings
from app.prediction_service import (
    load_model, generate_predictions,
)
from app.shift_engine import get_working_dates_for_month

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/predict", tags=["predict"])


async def _get_working_dates(db, company_id: int, days: int) -> List[date]:
    today = date.today()
    end = today + timedelta(days=days + 30)

    # Collect all year/month pairs in range
    year_months = set()
    current = today
    while current <= end:
        year_months.add((current.year, current.month))
        if current.month == 12:
            current = date(current.year + 1, 1, 1)
        else:
            current = date(current.year, current.month + 1, 1)

    configs_by_month = await crud.get_work_week_configs_for_range(
        db, company_id, list(year_months)
    )

    all_dates = []
    for (y, m), configs in configs_by_month.items():
        month_dates = get_working_dates_for_month(y, m, configs)
        all_dates.extend(month_dates)

    working = sorted(d for d in set(all_dates) if d >= today)

    if not working:
        # Fallback: Mon-Fri if no config
        working = []
        current = today
        while len(working) < days:
            if current.weekday() < 5:
                working.append(current)
            current += timedelta(days=1)

    return working[:days]


@router.get("/heatmap")
async def get_heatmap(
    days: int = Query(default=30, ge=1, le=90),
    shift: str = Query(default="all"),
    db: AsyncSession = Depends(get_db),
):
    company = await crud.get_company_config(db)
    if not company:
        raise HTTPException(status_code=404, detail="Company not configured")

    stations = await crud.get_all_stations(db)
    if not stations:
        raise HTTPException(status_code=404, detail="No stations configured. Import threshold file first.")

    shifts_db = await crud.get_shifts(db, company.id)
    rules = await crud.get_rotation_rules(db, company.id)

    model, feature_cols = load_model(settings.model_path, settings.feature_columns_path)
    fallback_rates = await crud.get_absence_rate_per_station(db)
    emp_counts = await crud.get_distinct_employee_count_per_station(db)

    working_dates = await _get_working_dates(db, company.id, days)

    shifts_list = [
        {"shift_number": s.shift_number, "shift_name": s.shift_name, "headcount": s.headcount}
        for s in shifts_db
    ]

    # Filter by shift if specified
    if shift != "all":
        try:
            shift_num = int(shift)
            shifts_list = [s for s in shifts_list if s["shift_number"] == shift_num]
        except ValueError:
            pass

    stations_list = [
        {
            "station": s.station,
            "min_employees_per_shift": s.min_employees_per_shift,
            "station_group": s.station_group,
        }
        for s in stations
    ]

    from app.shift_engine import get_all_shifts_for_date_range
    if working_dates:
        shift_map = get_all_shifts_for_date_range(
            working_dates[0], working_dates[-1],
            rules, company.shift_cycle_weeks,
            company.num_shifts, company.reference_monday,
        )
    else:
        shift_map = {}

    predictions = generate_predictions(
        working_dates=working_dates,
        stations=stations_list,
        shifts=shifts_list,
        model=model,
        feature_columns=feature_cols,
        fallback_rates=fallback_rates,
        total_employees_per_station=emp_counts,
        shift_map=shift_map,
    )

    return {
        "heatmap": predictions,
        "working_dates": [d.isoformat() for d in working_dates],
        "stations": [s["station"] for s in stations_list],
        "shifts": [{"shift_number": s["shift_number"], "shift_name": s["shift_name"]} for s in shifts_list],
    }


@router.get("/critical")
async def get_critical(
    days: int = Query(default=30, ge=1, le=90),
    threshold: int = Query(default=90, ge=50, le=100),
    db: AsyncSession = Depends(get_db),
):
    company = await crud.get_company_config(db)
    if not company:
        raise HTTPException(status_code=404, detail="Company not configured")

    stations = await crud.get_all_stations(db)
    if not stations:
        raise HTTPException(status_code=404, detail="No stations configured")

    shifts_db = await crud.get_shifts(db, company.id)
    rules = await crud.get_rotation_rules(db, company.id)

    model, feature_cols = load_model(settings.model_path, settings.feature_columns_path)
    fallback_rates = await crud.get_absence_rate_per_station(db)
    emp_counts = await crud.get_distinct_employee_count_per_station(db)

    working_dates = await _get_working_dates(db, company.id, days)

    shifts_list = [
        {"shift_number": s.shift_number, "shift_name": s.shift_name, "headcount": s.headcount}
        for s in shifts_db
    ]

    stations_list = [
        {
            "station": s.station,
            "min_employees_per_shift": s.min_employees_per_shift,
            "station_group": s.station_group,
        }
        for s in stations
    ]

    from app.shift_engine import get_all_shifts_for_date_range
    if working_dates:
        shift_map = get_all_shifts_for_date_range(
            working_dates[0], working_dates[-1],
            rules, company.shift_cycle_weeks,
            company.num_shifts, company.reference_monday,
        )
    else:
        shift_map = {}

    predictions = generate_predictions(
        working_dates=working_dates,
        stations=stations_list,
        shifts=shifts_list,
        model=model,
        feature_columns=feature_cols,
        fallback_rates=fallback_rates,
        total_employees_per_station=emp_counts,
        shift_map=shift_map,
    )

    # Filter to critical/high/medium
    critical = [
        p for p in predictions
        if p["severity"] is not None and p["capacity_pct"] < threshold
    ]

    # Sort by capacity_pct ascending (worst first)
    critical.sort(key=lambda x: x["capacity_pct"])

    return {
        "critical": critical,
        "total": len(critical),
        "threshold_pct": threshold,
    }
