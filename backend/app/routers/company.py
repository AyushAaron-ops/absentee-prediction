from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas import CompanySetupIn, CompanyConfigOut, ShiftDefinitionIn, ShiftRotationRuleIn
from app import crud

router = APIRouter(prefix="/api/company", tags=["company"])


@router.post("/setup", response_model=CompanyConfigOut)
async def setup_company(data: CompanySetupIn, db: AsyncSession = Depends(get_db)):
    company = await crud.create_company_config(db, data)
    shifts = await crud.get_shifts(db, company.id)
    rules = await crud.get_rotation_rules(db, company.id)

    return CompanyConfigOut(
        id=company.id,
        company_name=company.company_name,
        industry=company.industry,
        total_employees=company.total_employees,
        num_shifts=company.num_shifts,
        shift_cycle_weeks=company.shift_cycle_weeks,
        reference_monday=company.reference_monday,
        created_at=company.created_at,
        updated_at=company.updated_at,
        shifts=[
            ShiftDefinitionIn(
                shift_number=s.shift_number,
                shift_name=s.shift_name,
                start_time=s.start_time,
                end_time=s.end_time,
                headcount=s.headcount,
            )
            for s in shifts
        ],
        rotation_rules=[
            ShiftRotationRuleIn(
                week_number=r["week_number"],
                from_shift=r["from_shift"],
                to_shift=r["to_shift"],
            )
            for r in rules
        ],
    )


@router.get("/config", response_model=CompanyConfigOut)
async def get_company_config(db: AsyncSession = Depends(get_db)):
    company = await crud.get_company_config(db)
    if not company:
        raise HTTPException(status_code=404, detail="Company not configured yet")

    shifts = await crud.get_shifts(db, company.id)
    rules = await crud.get_rotation_rules(db, company.id)

    return CompanyConfigOut(
        id=company.id,
        company_name=company.company_name,
        industry=company.industry,
        total_employees=company.total_employees,
        num_shifts=company.num_shifts,
        shift_cycle_weeks=company.shift_cycle_weeks,
        reference_monday=company.reference_monday,
        created_at=company.created_at,
        updated_at=company.updated_at,
        shifts=[
            ShiftDefinitionIn(
                shift_number=s.shift_number,
                shift_name=s.shift_name,
                start_time=s.start_time,
                end_time=s.end_time,
                headcount=s.headcount,
            )
            for s in shifts
        ],
        rotation_rules=[
            ShiftRotationRuleIn(
                week_number=r["week_number"],
                from_shift=r["from_shift"],
                to_shift=r["to_shift"],
            )
            for r in rules
        ],
    )


@router.put("/config", response_model=CompanyConfigOut)
async def update_company_config(data: CompanySetupIn, db: AsyncSession = Depends(get_db)):
    company = await crud.update_company_config(db, data)
    if not company:
        raise HTTPException(status_code=404, detail="Company config not found")

    shifts = await crud.get_shifts(db, company.id)
    rules = await crud.get_rotation_rules(db, company.id)

    return CompanyConfigOut(
        id=company.id,
        company_name=company.company_name,
        industry=company.industry,
        total_employees=company.total_employees,
        num_shifts=company.num_shifts,
        shift_cycle_weeks=company.shift_cycle_weeks,
        reference_monday=company.reference_monday,
        created_at=company.created_at,
        updated_at=company.updated_at,
        shifts=[
            ShiftDefinitionIn(
                shift_number=s.shift_number,
                shift_name=s.shift_name,
                start_time=s.start_time,
                end_time=s.end_time,
                headcount=s.headcount,
            )
            for s in shifts
        ],
        rotation_rules=[
            ShiftRotationRuleIn(
                week_number=r["week_number"],
                from_shift=r["from_shift"],
                to_shift=r["to_shift"],
            )
            for r in rules
        ],
    )
