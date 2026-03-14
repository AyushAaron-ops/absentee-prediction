import io
import logging
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
import pandas as pd

from app.database import get_db
from app import crud
from app.config import settings
from app.prediction_service import load_model, generate_predictions
from app.shift_engine import get_working_dates_for_month, get_all_shifts_for_date_range

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/download", tags=["download"])


@router.get("/critical")
async def download_critical(
    days: int = Query(default=30, ge=1, le=90),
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

    # Working dates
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

    working_dates = sorted(d for d in set(all_dates) if d >= today)[:days]

    if not working_dates:
        working_dates = []
        current = today
        while len(working_dates) < days:
            if current.weekday() < 5:
                working_dates.append(current)
            current += timedelta(days=1)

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

    critical = [p for p in predictions if p["severity"] is not None]
    critical.sort(key=lambda x: (x["date"], x["capacity_pct"]))

    # Build Excel
    rows = []
    for p in critical:
        rows.append({
            "Date": p["date"],
            "Station": p["station"],
            "Group": p["station_group"],
            "Shift": p["shift_name"],
            "Shift #": p["shift_number"],
            "Required": p["required"],
            "Available": p["available"],
            "Capacity %": round(p["capacity_pct"], 1),
            "Severity": p["severity"],
            "Risk Factors": p["risk_factors"],
            "Absence %": round(p["absence_pct"], 1),
        })

    df = pd.DataFrame(rows)

    output = io.BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Critical Stations")

        workbook = writer.book
        worksheet = writer.sheets["Critical Stations"]

        # Style header
        from openpyxl.styles import PatternFill, Font, Alignment
        header_fill = PatternFill(start_color="1E2235", end_color="1E2235", fill_type="solid")
        header_font = Font(color="FFFFFF", bold=True)

        for cell in worksheet[1]:
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center")

        # Auto-width columns
        for col in worksheet.columns:
            max_len = max(len(str(cell.value or "")) for cell in col)
            worksheet.column_dimensions[col[0].column_letter].width = min(max_len + 4, 40)

        # Severity color coding
        sev_colors = {
            "CRITICAL": "FFCCCC",
            "HIGH": "FFE0CC",
            "MEDIUM": "FFFACE",
        }
        sev_col_idx = None
        for idx, cell in enumerate(worksheet[1], 1):
            if cell.value == "Severity":
                sev_col_idx = idx
                break

        if sev_col_idx:
            for row in worksheet.iter_rows(min_row=2):
                sev_cell = row[sev_col_idx - 1]
                color = sev_colors.get(str(sev_cell.value or ""), None)
                if color:
                    sev_cell.fill = PatternFill(start_color=color, end_color=color, fill_type="solid")

    output.seek(0)
    filename = f"critical_stations_{today.isoformat()}.xlsx"

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
