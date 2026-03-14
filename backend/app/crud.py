"""
crud.py — ALL database queries live here.
No raw SQL or ORM calls in routers or services.
"""
import logging
from datetime import date, datetime
from typing import List, Optional, Dict, Any, Tuple

from sqlalchemy import select, delete, update, func, and_, Integer
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    CompanyConfig, ShiftDefinition, ShiftRotationRule,
    WorkWeekConfig, StationThreshold, HistoricAbsence,
)
from app.schemas import CompanySetupIn

logger = logging.getLogger(__name__)


# ── Company ───────────────────────────────────────────────────────────────────

async def get_company_config(db: AsyncSession) -> Optional[CompanyConfig]:
    result = await db.execute(
        select(CompanyConfig).order_by(CompanyConfig.id.desc()).limit(1)
    )
    return result.scalar_one_or_none()


async def create_company_config(db: AsyncSession, data: CompanySetupIn) -> CompanyConfig:
    await db.execute(delete(ShiftRotationRule))
    await db.execute(delete(WorkWeekConfig))
    await db.execute(delete(ShiftDefinition))
    await db.execute(delete(CompanyConfig))
    await db.flush()

    company = CompanyConfig(
        company_name=data.company_name,
        industry=data.industry,
        total_employees=data.total_employees,
        num_shifts=data.num_shifts,
        shift_cycle_weeks=data.shift_cycle_weeks,
        reference_monday=data.reference_monday,
    )
    db.add(company)
    await db.flush()

    for s in data.shifts:
        db.add(ShiftDefinition(
            company_id=company.id,
            shift_number=s.shift_number,
            shift_name=s.shift_name,
            start_time=s.start_time,
            end_time=s.end_time,
            headcount=s.headcount,
        ))

    for r in data.rotation_rules:
        db.add(ShiftRotationRule(
            company_id=company.id,
            week_number=r.week_number,
            from_shift=r.from_shift,
            to_shift=r.to_shift,
        ))

    await db.flush()
    return company


async def update_company_config(db: AsyncSession, data: CompanySetupIn) -> Optional[CompanyConfig]:
    company = await get_company_config(db)
    if not company:
        return await create_company_config(db, data)

    await db.execute(update(CompanyConfig).where(CompanyConfig.id == company.id).values(
        company_name=data.company_name,
        industry=data.industry,
        total_employees=data.total_employees,
        num_shifts=data.num_shifts,
        shift_cycle_weeks=data.shift_cycle_weeks,
        reference_monday=data.reference_monday,
        updated_at=datetime.now(),
    ))

    await db.execute(delete(ShiftDefinition).where(ShiftDefinition.company_id == company.id))
    await db.execute(delete(ShiftRotationRule).where(ShiftRotationRule.company_id == company.id))
    await db.flush()

    for s in data.shifts:
        db.add(ShiftDefinition(
            company_id=company.id,
            shift_number=s.shift_number,
            shift_name=s.shift_name,
            start_time=s.start_time,
            end_time=s.end_time,
            headcount=s.headcount,
        ))

    for r in data.rotation_rules:
        db.add(ShiftRotationRule(
            company_id=company.id,
            week_number=r.week_number,
            from_shift=r.from_shift,
            to_shift=r.to_shift,
        ))

    await db.flush()
    return company


async def get_shifts(db: AsyncSession, company_id: int) -> List[ShiftDefinition]:
    result = await db.execute(
        select(ShiftDefinition)
        .where(ShiftDefinition.company_id == company_id)
        .order_by(ShiftDefinition.shift_number)
    )
    return result.scalars().all()


async def get_rotation_rules(db: AsyncSession, company_id: int) -> List[Dict[str, Any]]:
    result = await db.execute(
        select(ShiftRotationRule)
        .where(ShiftRotationRule.company_id == company_id)
        .order_by(ShiftRotationRule.week_number, ShiftRotationRule.from_shift)
    )
    rules = result.scalars().all()
    return [
        {"week_number": r.week_number, "from_shift": r.from_shift, "to_shift": r.to_shift}
        for r in rules
    ]


# ── Work Week Config ──────────────────────────────────────────────────────────

async def get_work_week_config(
    db: AsyncSession, company_id: int, year: int, month: int
) -> List[WorkWeekConfig]:
    result = await db.execute(
        select(WorkWeekConfig).where(
            and_(
                WorkWeekConfig.company_id == company_id,
                WorkWeekConfig.year == year,
                WorkWeekConfig.month == month,
            )
        ).order_by(WorkWeekConfig.week_of_month)
    )
    return result.scalars().all()


async def upsert_work_week_config(
    db: AsyncSession,
    company_id: int,
    year: int,
    month: int,
    weeks: List[Dict[str, Any]],
) -> List[WorkWeekConfig]:
    await db.execute(
        delete(WorkWeekConfig).where(
            and_(
                WorkWeekConfig.company_id == company_id,
                WorkWeekConfig.year == year,
                WorkWeekConfig.month == month,
            )
        )
    )
    await db.flush()

    created = []
    for w in weeks:
        obj = WorkWeekConfig(
            company_id=company_id,
            year=year,
            month=month,
            week_of_month=w["week_of_month"],
            working_days=w["working_days"],
            day_pattern=w["day_pattern"],
        )
        db.add(obj)
        created.append(obj)

    await db.flush()
    return created


async def get_work_week_configs_for_range(
    db: AsyncSession,
    company_id: int,
    year_months: List[Tuple[int, int]],
) -> Dict[Tuple[int, int], List[Dict[str, Any]]]:
    if not year_months:
        return {}

    result: Dict[Tuple[int, int], List[Dict[str, Any]]] = {}
    for year, month in year_months:
        configs = await get_work_week_config(db, company_id, year, month)
        result[(year, month)] = [
            {
                "week_of_month": c.week_of_month,
                "working_days": c.working_days,
                "day_pattern": c.day_pattern,
            }
            for c in configs
        ]
    return result


# ── Station Threshold ─────────────────────────────────────────────────────────

async def upsert_station_thresholds(
    db: AsyncSession, records: List[Dict[str, Any]]
) -> int:
    if not records:
        return 0

    await db.execute(delete(StationThreshold))
    await db.flush()

    count = 0
    for rec in records:
        db.add(StationThreshold(
            station=rec["station"],
            min_employees_per_shift=rec["min_employees_per_shift"],
            total_employees=rec.get("total_employees", 0),
            station_group=rec.get("station_group"),
        ))
        count += 1

    await db.flush()
    return count


async def get_all_stations(db: AsyncSession) -> List[StationThreshold]:
    result = await db.execute(
        select(StationThreshold).order_by(StationThreshold.station)
    )
    return result.scalars().all()


async def get_station_count(db: AsyncSession) -> int:
    result = await db.execute(select(func.count()).select_from(StationThreshold))
    return result.scalar_one()


# ── Historic Absences ─────────────────────────────────────────────────────────

async def bulk_insert_absences(
    db: AsyncSession,
    records: List[Dict[str, Any]],
    chunk_size: int = 5000,
) -> Dict[str, int]:
    """
    Bulk insert absence records in chunks.
    Deduplicates within batch and handles conflicts gracefully.
    Returns {"inserted": N, "skipped": N, "errors": N}
    """
    inserted = 0
    skipped = 0
    errors = 0

    # Deduplicate within the incoming batch first
    seen = set()
    deduped = []
    for rec in records:
        key = (rec["employee_id"], str(rec["attendance_date"]))
        if key not in seen:
            seen.add(key)
            deduped.append(rec)
        else:
            skipped += 1

    for i in range(0, len(deduped), chunk_size):
        chunk = deduped[i : i + chunk_size]
        try:
            for rec in chunk:
                obj = HistoricAbsence(
                    employee_id=rec["employee_id"],
                    employee_name=rec.get("employee_name", ""),
                    workstation=rec["workstation"],
                    shift_number=rec["shift_number"],
                    attendance_date=rec["attendance_date"],
                    absent=rec["absent"],
                )
                db.add(obj)
            await db.flush()
            inserted += len(chunk)
        except Exception as e:
            await db.rollback()
            logger.error(f"Chunk insert error at offset {i}: {e}")
            errors += len(chunk)

    return {"inserted": inserted, "skipped": skipped, "errors": errors}


async def get_absence_count(db: AsyncSession) -> int:
    result = await db.execute(select(func.count()).select_from(HistoricAbsence))
    return result.scalar_one()


async def get_absences_for_training(db: AsyncSession) -> List[Dict[str, Any]]:
    """Fetch all historic absences for ML training."""
    result = await db.execute(
        select(
            HistoricAbsence.employee_id,
            HistoricAbsence.workstation,
            HistoricAbsence.shift_number,
            HistoricAbsence.attendance_date,
            HistoricAbsence.absent,
        ).order_by(HistoricAbsence.attendance_date)
    )
    rows = result.all()
    return [
        {
            "employee_id": r.employee_id,
            "workstation": r.workstation,
            "shift_number": r.shift_number,
            "attendance_date": r.attendance_date,
            "absent": r.absent,
        }
        for r in rows
    ]


async def get_absence_rate_per_station(
    db: AsyncSession,
) -> Dict[str, float]:
    """Return per-station average absence rate for fallback prediction."""
    result = await db.execute(
        select(
            HistoricAbsence.workstation,
            func.avg(HistoricAbsence.absent.cast(Integer)).label("avg_absent"),
        ).group_by(HistoricAbsence.workstation)
    )
    return {row.workstation: float(row.avg_absent or 0.08) for row in result.all()}


async def get_distinct_employee_count_per_station(db: AsyncSession) -> Dict[str, int]:
    result = await db.execute(
        select(
            HistoricAbsence.workstation,
            func.count(func.distinct(HistoricAbsence.employee_id)).label("emp_count"),
        ).group_by(HistoricAbsence.workstation)
    )
    return {row.workstation: row.emp_count for row in result.all()}


async def get_busiest_absence_day(db: AsyncSession) -> str:
    """Return the day of week name with highest average absence rate."""
    result = await db.execute(
        select(
            func.extract("dow", HistoricAbsence.attendance_date).label("dow"),
            func.avg(HistoricAbsence.absent.cast(Integer)).label("avg_absent"),
        ).group_by("dow").order_by(
            func.avg(HistoricAbsence.absent.cast(Integer)).desc()
        ).limit(1)
    )
    row = result.first()
    if row:
        day_names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
        return day_names[int(row.dow)]
    return "Monday"
