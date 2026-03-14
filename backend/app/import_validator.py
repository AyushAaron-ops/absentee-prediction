"""
import_validator.py — Excel column detection and data normalization.
"""
import pandas as pd
import numpy as np
from datetime import datetime
from typing import Tuple, Dict, Optional
import re
import logging

logger = logging.getLogger(__name__)

STATION_COLUMN_VARIANTS = [
    "station", "workstation", "work station", "station code",
    "id", "code", "work center", "wc"
]

THRESHOLD_COLUMN_VARIANTS = [
    "min employees", "minimum", "threshold", "required",
    "min per shift", "headcount", "number of technicians",
    "number of technicians in 1 shift", "min employees per shift"
]

EMPLOYEE_ID_VARIANTS = [
    "employee id", "emp id", "id", "staff id", "worker id",
    "badge no", "badge number", "employee_id"
]

EMPLOYEE_NAME_VARIANTS = [
    "name", "employee name", "full name", "staff name",
    "emp name", "employee_name"
]

DATE_VARIANTS = [
    "date", "attendance date", "work date", "day", "attendance_date"
]

ABSENT_VARIANTS = [
    "absent", "absence", "present", "status", "attendance",
    "is_absent", "isabsent"
]


def _normalize_col(col: str) -> str:
    """Lowercase and strip a column name."""
    return str(col).lower().strip()


def _find_column(df_cols: list, variants: list) -> Optional[str]:
    """Return the first df column that matches any variant (case-insensitive)."""
    normalized = {_normalize_col(c): c for c in df_cols}
    for variant in variants:
        if variant.lower() in normalized:
            return normalized[variant.lower()]
    return None


def detect_threshold_columns(df: pd.DataFrame) -> Tuple[str, str]:
    """
    Returns (station_col, threshold_col) from the dataframe.
    Raises ValueError if not found.
    """
    cols = list(df.columns)
    station_col = _find_column(cols, STATION_COLUMN_VARIANTS)
    threshold_col = _find_column(cols, THRESHOLD_COLUMN_VARIANTS)

    if station_col is None:
        raise ValueError(
            f"Cannot find station column. Found columns: {cols}. "
            f"Expected one of: {STATION_COLUMN_VARIANTS}"
        )
    if threshold_col is None:
        raise ValueError(
            f"Cannot find threshold column. Found columns: {cols}. "
            f"Expected one of: {THRESHOLD_COLUMN_VARIANTS}"
        )

    return station_col, threshold_col


def detect_absence_columns(df: pd.DataFrame) -> Dict[str, str]:
    """
    Returns dict mapping role -> actual_column_name.
    Keys: 'employee_id', 'employee_name' (optional), 'station', 'date', 'absent'
    """
    cols = list(df.columns)
    result = {}

    emp_id = _find_column(cols, EMPLOYEE_ID_VARIANTS)
    if emp_id is None:
        raise ValueError(
            f"Cannot find employee ID column. Found: {cols}. "
            f"Expected one of: {EMPLOYEE_ID_VARIANTS}"
        )
    result["employee_id"] = emp_id

    emp_name = _find_column(cols, EMPLOYEE_NAME_VARIANTS)
    if emp_name:
        result["employee_name"] = emp_name

    station = _find_column(cols, STATION_COLUMN_VARIANTS)
    if station is None:
        raise ValueError(
            f"Cannot find station column. Found: {cols}. "
            f"Expected one of: {STATION_COLUMN_VARIANTS}"
        )
    result["station"] = station

    date_col = _find_column(cols, DATE_VARIANTS)
    if date_col is None:
        raise ValueError(
            f"Cannot find date column. Found: {cols}. "
            f"Expected one of: {DATE_VARIANTS}"
        )
    result["date"] = date_col

    absent_col = _find_column(cols, ABSENT_VARIANTS)
    if absent_col is None:
        raise ValueError(
            f"Cannot find absent/present column. Found: {cols}. "
            f"Expected one of: {ABSENT_VARIANTS}"
        )
    result["absent"] = absent_col

    return result


def normalize_absent_column(series: pd.Series, col_name: str = "") -> pd.Series:
    """
    Normalize various absent/present encodings to boolean True/False.

    True (absent):  1, "1", True, "true", "yes", "y", "a", "absent", "leave", "lwp"
    False (present): 0, "0", False, "false", "no", "n", "p", "present", "wo", "working"

    If column name contains "present", logic is INVERTED.
    """
    is_present_col = "present" in col_name.lower()

    def _parse(val):
        if pd.isna(val):
            return False
        if isinstance(val, bool):
            result = val
        elif isinstance(val, (int, float)):
            result = bool(val)
        else:
            s = str(val).strip().lower()
            if s in ("1", "true", "yes", "y", "a", "absent", "leave", "lwp"):
                result = True
            elif s in ("0", "false", "no", "n", "p", "present", "wo", "working"):
                result = False
            else:
                result = False

        if is_present_col:
            return not result
        return result

    return series.apply(_parse)


def validate_date_column(series: pd.Series) -> pd.Series:
    """
    Try multiple date formats and return a datetime Series.
    Raises ValueError if too many dates fail to parse.
    """
    formats = [
        None,               # pandas auto-detect with dayfirst=True
        "%d-%m-%Y",
        "%d/%m/%Y",
        "%Y-%m-%d",
        "%m/%d/%Y",
        "%d-%b-%Y",
        "%d %b %Y",
        "%Y/%m/%d",
    ]

    best_result = None
    best_valid_count = 0

    for fmt in formats:
        try:
            if fmt is None:
                parsed = pd.to_datetime(series, dayfirst=True, errors="coerce")
            else:
                parsed = pd.to_datetime(series, format=fmt, errors="coerce")

            valid_count = parsed.notna().sum()
            if valid_count > best_valid_count:
                best_valid_count = valid_count
                best_result = parsed
        except Exception:
            continue

    if best_result is None or best_valid_count == 0:
        raise ValueError(f"Cannot parse date column. Sample values: {series.head(5).tolist()}")

    total = len(series.dropna())
    if best_valid_count < total * 0.5:
        logger.warning(
            f"Only {best_valid_count}/{total} dates parsed successfully. "
            f"Sample: {series.head(5).tolist()}"
        )

    return best_result


def extract_station_group(station_name: str) -> str:
    """
    Return the alphabetic prefix before the first digit.
    Examples:
        "WC10"    -> "WC"
        "SA01.1"  -> "SA"
        "PAINT01" -> "PAINT"
        "CH02"    -> "CH"
        "STATION1"-> "STATION"
    """
    if not station_name:
        return "OTHER"
    match = re.match(r"^([A-Za-z]+)", str(station_name).strip())
    if match:
        return match.group(1).upper()
    return "OTHER"


def read_excel_file(file_path: str) -> pd.DataFrame:
    """
    Read an Excel file (.xlsx or .xls), handling both formats.
    """
    path_lower = file_path.lower()
    try:
        if path_lower.endswith(".xls"):
            df = pd.read_excel(file_path, engine="xlrd")
        else:
            df = pd.read_excel(file_path, engine="openpyxl")
        return df
    except Exception as e:
        raise ValueError(f"Cannot read Excel file '{file_path}': {e}")


def parse_threshold_file(file_path: str) -> pd.DataFrame:
    """
    Parse a station threshold Excel file.
    Returns DataFrame with columns: station, min_employees_per_shift, station_group
    """
    df = read_excel_file(file_path)
    df.columns = [str(c).strip() for c in df.columns]
    df = df.dropna(how="all")

    station_col, threshold_col = detect_threshold_columns(df)

    result = pd.DataFrame()
    result["station"] = df[station_col].astype(str).str.strip()
    result["min_employees_per_shift"] = pd.to_numeric(df[threshold_col], errors="coerce").fillna(0).astype(int)
    result["station_group"] = result["station"].apply(extract_station_group)

    # Drop rows with empty station names
    result = result[result["station"].str.len() > 0]
    result = result[result["station"] != "nan"]

    return result.reset_index(drop=True)


def parse_absence_file(file_path: str) -> pd.DataFrame:
    """
    Parse a historic absence Excel file.
    Returns DataFrame with columns:
        employee_id, employee_name, workstation, attendance_date, absent
    """
    df = read_excel_file(file_path)
    df.columns = [str(c).strip() for c in df.columns]
    df = df.dropna(how="all")

    col_map = detect_absence_columns(df)

    result = pd.DataFrame()
    result["employee_id"] = df[col_map["employee_id"]].astype(str).str.strip()
    result["employee_name"] = (
        df[col_map["employee_name"]].astype(str).str.strip()
        if "employee_name" in col_map
        else pd.Series([""] * len(df))
    )
    result["workstation"] = df[col_map["station"]].astype(str).str.strip()
    result["attendance_date"] = validate_date_column(df[col_map["date"]])
    result["absent"] = normalize_absent_column(df[col_map["absent"]], col_map["absent"])

    # Drop rows with missing critical fields
    result = result.dropna(subset=["employee_id", "workstation", "attendance_date"])
    result = result[result["employee_id"] != "nan"]
    result = result[result["workstation"] != "nan"]

    result["attendance_date"] = result["attendance_date"].dt.date

    return result.reset_index(drop=True)
