import logging
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app import crud
from app.config import settings
from app.prediction_service import load_model, generate_predictions, compute_dashboard_stats
from app.shift_engine import get_working_dates_for_month, get_all_shifts_for_date_range

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/summary")
async def get_dashboard_summary(
    days: int = Query(default=30, ge=7, le=90),
    db: AsyncSession = Depends(get_db),
):
    company = await crud.get_company_config(db)
    if not company:
        raise HTTPException(status_code=404, detail="Company not configured")

    stations = await crud.get_all_stations(db)
    if not stations:
        raise HTTPException(status_code=200, detail="No stations configured")

    shifts_db = await crud.get_shifts(db, company.id)
    rules = await crud.get_rotation_rules(db, company.id)

    model, feature_cols = load_model(settings.model_path, settings.feature_columns_path)
    fallback_rates = await crud.get_absence_rate_per_station(db)
    emp_counts = await crud.get_distinct_employee_count_per_station(db)

    # Get working dates
    today = date.today()
    year_months = set()
    current = today
    while current <= today + timedelta(days=days + 30):
        year_months.add((current.year, current.month))
        if current.month == 12:
            current = date(current.year + 1, 1, 1)
        else:
            current = date(current.year, current.month + 1, 1)

    configs_by_month = await crud.get_work_week_configs_for_range(
        db, company.id, list(year_months)
    )

    all_dates = []
    for (y, m), configs in configs_by_month.items():
        month_dates = get_working_dates_for_month(y, m, configs)
        all_dates.extend(month_dates)

    working_dates = sorted(d for d in set(all_dates) if d >= today)

    if not working_dates:
        working_dates = []
        current = today
        while len(working_dates) < days:
            if current.weekday() < 5:
                working_dates.append(current)
            current += timedelta(days=1)

    working_dates = working_dates[:days]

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

    shift_map = {}
    if working_dates:
        shift_map = get_all_shifts_for_date_range(
            working_dates[0], working_dates[-1],
            rules, company.shift_cycle_weeks,
            company.num_shifts, company.reference_monday,
        )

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

    return compute_dashboard_stats(predictions, company.company_name, shifts_list)
