from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import date, time, datetime


# ── Company ──────────────────────────────────────────────────────────────────

class ShiftDefinitionIn(BaseModel):
    shift_number: int
    shift_name: str
    start_time: time
    end_time: time
    headcount: int = 0


class ShiftRotationRuleIn(BaseModel):
    week_number: int
    from_shift: int
    to_shift: int


class CompanySetupIn(BaseModel):
    company_name: str = Field(..., min_length=1, max_length=100)
    industry: Optional[str] = None
    total_employees: Optional[int] = None
    num_shifts: int = Field(..., ge=1, le=10)
    shift_cycle_weeks: int = Field(default=1, ge=1, le=8)
    reference_monday: date
    shifts: List[ShiftDefinitionIn]
    rotation_rules: List[ShiftRotationRuleIn] = []


class CompanyConfigOut(BaseModel):
    id: int
    company_name: str
    industry: Optional[str]
    total_employees: Optional[int]
    num_shifts: int
    shift_cycle_weeks: int
    reference_monday: date
    created_at: Optional[datetime]
    updated_at: Optional[datetime]
    shifts: List[ShiftDefinitionIn] = []
    rotation_rules: List[ShiftRotationRuleIn] = []

    class Config:
        from_attributes = True


# ── Work Week ─────────────────────────────────────────────────────────────────

class WorkWeekEntryIn(BaseModel):
    week_of_month: int = Field(..., ge=1, le=5)
    working_days: int = Field(..., ge=4, le=7)
    day_pattern: str  # "MON-THU", "MON-FRI", "MON-SAT", "MON-SUN"


class WorkWeekConfigIn(BaseModel):
    year: int
    month: int = Field(..., ge=1, le=12)
    weeks: List[WorkWeekEntryIn]


class WorkWeekConfigOut(BaseModel):
    year: int
    month: int
    weeks: List[WorkWeekEntryIn]


class WorkingDatePreviewOut(BaseModel):
    dates: List[date]


# ── Station Threshold ─────────────────────────────────────────────────────────

class StationThresholdOut(BaseModel):
    station: str
    min_employees_per_shift: int
    total_employees: int
    station_group: Optional[str]

    class Config:
        from_attributes = True


# ── Attendance ────────────────────────────────────────────────────────────────

class AttendanceRecordIn(BaseModel):
    employee_id: str
    employee_name: Optional[str] = None
    workstation: str
    shift_number: int
    attendance_date: date
    absent: bool


class ImportStatusOut(BaseModel):
    thresholds_loaded: bool
    absences_loaded: bool
    total_absence_records: int
    total_stations: int
    model_trained: bool
    model_path: Optional[str]


# ── Prediction ────────────────────────────────────────────────────────────────

class HeatmapCellOut(BaseModel):
    station: str
    station_group: Optional[str]
    date: date
    shift_number: int
    shift_name: str
    absence_pct: float
    available: int
    required: int
    capacity_pct: float
    severity: Optional[str]


class CriticalStationOut(BaseModel):
    date: date
    station: str
    station_group: Optional[str]
    shift_number: int
    shift_name: str
    required: int
    available: int
    capacity_pct: float
    severity: str
    risk_factors: str


# ── Dashboard ─────────────────────────────────────────────────────────────────

class DashboardSummaryStats(BaseModel):
    total_stations: int
    total_workers: int
    avg_daily_absentees: float
    days_with_critical_alerts: int
    overall_avg_capacity_pct: float
    busiest_absence_day: str
    highest_risk_station: str


class ShiftBreakdownItem(BaseModel):
    shift_name: str
    shift_number: int
    avg_absence_pct: float


class StationGroupItem(BaseModel):
    group: str
    station_count: int
    avg_absence_pct: float


class WeeklyTrendItem(BaseModel):
    week: str
    avg_absence_pct: float


class DashboardSummaryOut(BaseModel):
    company_name: str
    prediction_window_days: int
    summary: DashboardSummaryStats
    shift_breakdown: List[ShiftBreakdownItem]
    station_groups: List[StationGroupItem]
    weekly_trend: List[WeeklyTrendItem]


# ── Model ─────────────────────────────────────────────────────────────────────

class ModelStatusOut(BaseModel):
    trained: bool
    model_path: Optional[str]
    feature_columns_path: Optional[str]
    training_rows: Optional[int]
    last_trained: Optional[str]
    status: str


class RetrainResponseOut(BaseModel):
    status: str
    job_id: str


# ── Health ────────────────────────────────────────────────────────────────────

class HealthOut(BaseModel):
    status: str
    database: str
    model_loaded: bool


class ImportFilePathIn(BaseModel):
    file_path: str
