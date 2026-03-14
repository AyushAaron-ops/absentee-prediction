from sqlalchemy import (
    Column, Integer, String, Boolean, Date, Time, DateTime, ForeignKey,
    UniqueConstraint, Index, func
)
from sqlalchemy.orm import DeclarativeBase, relationship


class Base(DeclarativeBase):
    pass


class CompanyConfig(Base):
    __tablename__ = "company_config"

    id = Column(Integer, primary_key=True, autoincrement=True)
    company_name = Column(String(100), nullable=False)
    industry = Column(String(100))
    total_employees = Column(Integer)
    num_shifts = Column(Integer, nullable=False)
    shift_cycle_weeks = Column(Integer, nullable=False, default=1)
    reference_monday = Column(Date, nullable=False)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    shift_definitions = relationship("ShiftDefinition", back_populates="company", cascade="all, delete-orphan")
    rotation_rules = relationship("ShiftRotationRule", back_populates="company", cascade="all, delete-orphan")
    work_week_configs = relationship("WorkWeekConfig", back_populates="company", cascade="all, delete-orphan")


class ShiftDefinition(Base):
    __tablename__ = "shift_definitions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    company_id = Column(Integer, ForeignKey("company_config.id"), nullable=False)
    shift_number = Column(Integer, nullable=False)
    shift_name = Column(String(50), nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    headcount = Column(Integer, default=0)

    company = relationship("CompanyConfig", back_populates="shift_definitions")


class ShiftRotationRule(Base):
    __tablename__ = "shift_rotation_rules"

    id = Column(Integer, primary_key=True, autoincrement=True)
    company_id = Column(Integer, ForeignKey("company_config.id"), nullable=False)
    week_number = Column(Integer, nullable=False)
    from_shift = Column(Integer, nullable=False)
    to_shift = Column(Integer, nullable=False)

    company = relationship("CompanyConfig", back_populates="rotation_rules")


class WorkWeekConfig(Base):
    __tablename__ = "work_week_config"

    id = Column(Integer, primary_key=True, autoincrement=True)
    company_id = Column(Integer, ForeignKey("company_config.id"), nullable=False)
    year = Column(Integer, nullable=False)
    month = Column(Integer, nullable=False)
    week_of_month = Column(Integer, nullable=False)
    working_days = Column(Integer, nullable=False)
    day_pattern = Column(String(20), nullable=False)

    __table_args__ = (
        UniqueConstraint("company_id", "year", "month", "week_of_month", name="uq_workweek"),
    )

    company = relationship("CompanyConfig", back_populates="work_week_configs")


class StationThreshold(Base):
    __tablename__ = "station_threshold"

    station = Column(String(50), primary_key=True)
    min_employees_per_shift = Column(Integer, nullable=False)
    total_employees = Column(Integer, default=0)
    station_group = Column(String(50))


class HistoricAbsence(Base):
    __tablename__ = "historic_absences"

    id = Column(Integer, primary_key=True, autoincrement=True)
    employee_id = Column(String(30), nullable=False)
    employee_name = Column(String(100))
    workstation = Column(String(50), nullable=False)
    shift_number = Column(Integer, nullable=False)
    attendance_date = Column(Date, nullable=False)
    absent = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=func.now())

    __table_args__ = (
        UniqueConstraint("employee_id", "attendance_date", name="uq_emp_date"),
        Index("ix_workstation", "workstation"),
        Index("ix_attendance_date", "attendance_date"),
        Index("ix_shift_number", "shift_number"),
        Index("ix_ws_date_shift", "workstation", "attendance_date", "shift_number"),
    )
