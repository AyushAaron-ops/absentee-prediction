"""
prediction_service.py — Stateless ML training and prediction.
Receives data as arguments, returns predictions.
No imports from routers.
"""
import json
import logging
import os
from datetime import date, timedelta
from typing import List, Dict, Any, Optional, Tuple

import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)

# ── Festival / holiday dates ──────────────────────────────────────────────────

FESTIVAL_DATES = set([
    # 2024
    "2024-01-01", "2024-01-14", "2024-01-26",
    "2024-03-25", "2024-04-14", "2024-08-15",
    "2024-10-02", "2024-10-31", "2024-11-01", "2024-11-15",
    # 2025
    "2025-01-01", "2025-01-14", "2025-01-26",
    "2025-03-14", "2025-03-31", "2025-04-14",
    "2025-08-15", "2025-08-27", "2025-10-02",
    "2025-10-20", "2025-10-21", "2025-10-22", "2025-11-05",
    # 2026
    "2026-01-01", "2026-01-14", "2026-01-26",
    "2026-03-03", "2026-04-14", "2026-08-15",
    "2026-10-08", "2026-10-09", "2026-10-10",
])

FESTIVAL_DATES_SET = {
    date.fromisoformat(d) for d in FESTIVAL_DATES
}


def is_near_festival(d: date, window: int = 2) -> bool:
    for offset in range(-window, window + 1):
        if d + timedelta(days=offset) in FESTIVAL_DATES_SET:
            return True
    return False


def get_season(month: int) -> str:
    if month in (12, 1, 2):
        return "Winter"
    elif month in (3, 4, 5):
        return "Summer"
    elif month in (6, 7, 8, 9):
        return "Monsoon"
    else:
        return "Post_Monsoon"


def get_time_of_month(day: int) -> str:
    if day <= 10:
        return "Early"
    elif day <= 20:
        return "Mid"
    else:
        return "Late"


# ── Feature engineering ───────────────────────────────────────────────────────

def build_features(
    df: pd.DataFrame,
    feature_columns: Optional[List[str]] = None,
) -> Tuple[pd.DataFrame, List[str]]:
    """
    Build ML features from a DataFrame containing:
    attendance_date, workstation, shift_number

    Returns (feature_df, feature_columns_list)
    """
    df = df.copy()
    df["attendance_date"] = pd.to_datetime(df["attendance_date"])

    # Day of week one-hot
    df["day_of_week"] = df["attendance_date"].dt.dayofweek
    for i in range(7):
        df[f"dow_{i}"] = (df["day_of_week"] == i).astype(int)

    # Time of month one-hot
    df["tom"] = df["attendance_date"].dt.day.apply(get_time_of_month)
    for t in ["Early", "Mid", "Late"]:
        df[f"tom_{t}"] = (df["tom"] == t).astype(int)

    # Season one-hot
    df["season"] = df["attendance_date"].dt.month.apply(get_season)
    for s in ["Winter", "Summer", "Monsoon", "Post_Monsoon"]:
        df[f"season_{s}"] = (df["season"] == s).astype(int)

    # Near festival
    df["near_festival"] = df["attendance_date"].dt.date.apply(is_near_festival).astype(int)

    # Shift number (numeric)
    df["shift_number"] = df["shift_number"].astype(int)

    # Workstation one-hot
    if "workstation" in df.columns:
        ws_dummies = pd.get_dummies(df["workstation"], prefix="ws")
        df = pd.concat([df, ws_dummies], axis=1)

        # Extract station group and one-hot
        from app.import_validator import extract_station_group
        df["station_group"] = df["workstation"].apply(extract_station_group)
        sg_dummies = pd.get_dummies(df["station_group"], prefix="sg")
        df = pd.concat([df, sg_dummies], axis=1)

    # Select feature columns
    base_cols = (
        [f"dow_{i}" for i in range(7)]
        + [f"tom_{t}" for t in ["Early", "Mid", "Late"]]
        + [f"season_{s}" for s in ["Winter", "Summer", "Monsoon", "Post_Monsoon"]]
        + ["near_festival", "shift_number"]
    )

    ws_cols = [c for c in df.columns if c.startswith("ws_")]
    sg_cols = [c for c in df.columns if c.startswith("sg_")]
    all_feature_cols = base_cols + ws_cols + sg_cols

    if feature_columns is not None:
        # Align to saved columns, fill missing with 0
        for col in feature_columns:
            if col not in df.columns:
                df[col] = 0
        feature_df = df[feature_columns].fillna(0)
        return feature_df, feature_columns
    else:
        feature_df = df[all_feature_cols].fillna(0)
        return feature_df, all_feature_cols


# ── Training ──────────────────────────────────────────────────────────────────

def train_model(
    records: List[Dict[str, Any]],
    model_path: str,
    feature_columns_path: str,
) -> Dict[str, Any]:
    """
    Train XGBoost model on historic absence records.
    Returns info dict with training_rows, model_path, etc.
    """
    try:
        from xgboost import XGBClassifier
    except ImportError:
        raise RuntimeError("xgboost not installed. Run: pip install xgboost")

    if len(records) < 100:
        logger.warning(f"Only {len(records)} training rows — using fallback statistical model.")
        return {
            "trained": False,
            "training_rows": len(records),
            "fallback": True,
            "message": "Insufficient data for ML model. Using statistical fallback.",
        }

    df = pd.DataFrame(records)
    df["absent"] = df["absent"].astype(int)

    X, feature_cols = build_features(df)
    y = df["absent"].values

    model = XGBClassifier(
        objective="binary:logistic",
        eval_metric="logloss",
        n_estimators=200,
        max_depth=4,
        learning_rate=0.1,
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=10,
        random_state=42,
        use_label_encoder=False,
    )

    model.fit(X, y)
    model.save_model(model_path)

    with open(feature_columns_path, "w") as f:
        json.dump(feature_cols, f)

    logger.info(f"Model trained on {len(records)} rows. Saved to {model_path}")
    return {
        "trained": True,
        "training_rows": len(records),
        "fallback": False,
        "model_path": model_path,
        "feature_columns_path": feature_columns_path,
    }


def load_model(model_path: str, feature_columns_path: str):
    """Load trained XGBoost model and feature columns. Returns (model, feature_cols)."""
    try:
        from xgboost import XGBClassifier
        model = XGBClassifier()
        model.load_model(model_path)
        with open(feature_columns_path) as f:
            feature_cols = json.load(f)
        return model, feature_cols
    except Exception as e:
        logger.warning(f"Cannot load model: {e}")
        return None, None


# ── Prediction ────────────────────────────────────────────────────────────────

def predict_absence_probability(
    target_date: date,
    workstation: str,
    shift_number: int,
    model,
    feature_columns: List[str],
) -> float:
    """Return absence probability for one (date, workstation, shift) tuple."""
    row = pd.DataFrame([{
        "attendance_date": target_date,
        "workstation": workstation,
        "shift_number": shift_number,
    }])
    X, _ = build_features(row, feature_columns)
    prob = float(model.predict_proba(X)[0][1])
    return prob


def compute_severity(capacity_pct: float) -> Optional[str]:
    if capacity_pct < 70:
        return "CRITICAL"
    elif capacity_pct < 80:
        return "HIGH"
    elif capacity_pct < 90:
        return "MEDIUM"
    return None


def build_risk_factors(
    target_date: date,
    absence_pct: float,
) -> str:
    factors = []
    if target_date.weekday() == 0:
        factors.append("Monday")
    if is_near_festival(target_date):
        factors.append("Near festival")
    if get_season(target_date.month) == "Monsoon":
        factors.append("Monsoon season")
    if get_time_of_month(target_date.day) == "Late":
        factors.append("Late month")
    if absence_pct > 25:
        factors.append("High absence rate")
    return ", ".join(factors) if factors else "—"


def generate_predictions(
    working_dates: List[date],
    stations: List[Dict[str, Any]],
    shifts: List[Dict[str, Any]],
    model,
    feature_columns: Optional[List[str]],
    fallback_rates: Dict[str, float],
    total_employees_per_station: Dict[str, int],
    shift_map: Optional[Dict[date, Dict[int, int]]] = None,
) -> List[Dict[str, Any]]:
    """
    Generate predictions for all (date, station, shift) combinations.

    stations: list of dicts with keys: station, min_employees_per_shift, station_group
    shifts: list of dicts with keys: shift_number, shift_name, headcount
    shift_map: {date: {original_shift: actual_shift}} for rotation
    fallback_rates: {station: avg_absence_rate}
    total_employees_per_station: {station: count_of_distinct_employees}
    """
    results = []
    shift_lookup = {s["shift_number"]: s for s in shifts}

    for d in working_dates:
        for station in stations:
            station_name = station["station"]
            min_required = station["min_employees_per_shift"]
            station_group = station.get("station_group", "")

            for shift_info in shifts:
                shift_num = shift_info["shift_number"]
                shift_name = shift_info["shift_name"]

                # Determine actual shift number after rotation
                actual_shift = shift_num
                if shift_map and d in shift_map:
                    actual_shift = shift_map[d].get(shift_num, shift_num)

                # Get headcount for this station/shift
                total_workers = total_employees_per_station.get(station_name, 0)
                if total_workers == 0:
                    total_workers = shift_info.get("headcount", 0) or min_required * 2

                # Predict absence probability
                if model is not None and feature_columns is not None:
                    try:
                        prob = predict_absence_probability(
                            d, station_name, actual_shift, model, feature_columns
                        )
                    except Exception as e:
                        logger.debug(f"Prediction error for {station_name}/{d}: {e}")
                        prob = fallback_rates.get(station_name, 0.08)
                else:
                    prob = fallback_rates.get(station_name, 0.08)

                # Calculate metrics
                expected_absent = round(prob * total_workers)
                available = max(0, total_workers - expected_absent)
                absence_pct = prob * 100

                if min_required > 0:
                    capacity_pct = (available / min_required) * 100
                else:
                    capacity_pct = 100.0

                severity = compute_severity(capacity_pct) if min_required > 0 else None

                results.append({
                    "station": station_name,
                    "station_group": station_group,
                    "date": d,
                    "shift_number": shift_num,
                    "shift_name": shift_name,
                    "absence_pct": round(absence_pct, 2),
                    "available": available,
                    "required": min_required,
                    "capacity_pct": round(min(capacity_pct, 200), 2),
                    "severity": severity,
                    "total_workers": total_workers,
                    "risk_factors": build_risk_factors(d, absence_pct),
                })

    return results


def compute_dashboard_stats(
    predictions: List[Dict[str, Any]],
    company_name: str,
    shifts: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Compute summary statistics from prediction results."""
    if not predictions:
        return {
            "company_name": company_name,
            "prediction_window_days": 0,
            "summary": {
                "total_stations": 0,
                "total_workers": 0,
                "avg_daily_absentees": 0.0,
                "days_with_critical_alerts": 0,
                "overall_avg_capacity_pct": 0.0,
                "busiest_absence_day": "Monday",
                "highest_risk_station": "N/A",
            },
            "shift_breakdown": [],
            "station_groups": [],
            "weekly_trend": [],
        }

    df = pd.DataFrame(predictions)
    df["date"] = pd.to_datetime(df["date"])

    total_stations = df["station"].nunique()
    total_workers = df.groupby("station")["total_workers"].first().sum()
    avg_daily_absentees = (df["absence_pct"] / 100 * df["total_workers"]).mean()

    critical_days = df[df["severity"] == "CRITICAL"]["date"].nunique()
    overall_avg_cap = df["capacity_pct"].mean()

    # Busiest absence day
    df["dow"] = df["date"].dt.day_name()
    busiest = df.groupby("dow")["absence_pct"].mean().idxmax()

    # Highest risk station
    highest_risk = df.groupby("station")["absence_pct"].mean().idxmax()

    # Shift breakdown
    shift_breakdown = []
    for _, grp in df.groupby("shift_number"):
        snum = int(grp["shift_number"].iloc[0])
        sname = grp["shift_name"].iloc[0]
        shift_breakdown.append({
            "shift_name": sname,
            "shift_number": snum,
            "avg_absence_pct": round(float(grp["absence_pct"].mean()), 2),
        })

    # Station groups
    station_groups = []
    for grp_name, grp in df.groupby("station_group"):
        station_groups.append({
            "group": str(grp_name),
            "station_count": int(grp["station"].nunique()),
            "avg_absence_pct": round(float(grp["absence_pct"].mean()), 2),
        })

    # Weekly trend
    df["week"] = df["date"].dt.strftime("%Y-W%W")
    weekly = df.groupby("week")["absence_pct"].mean().reset_index()
    weekly_trend = [
        {"week": row["week"], "avg_absence_pct": round(float(row["absence_pct"]), 2)}
        for _, row in weekly.iterrows()
    ]

    unique_dates = df["date"].nunique()

    return {
        "company_name": company_name,
        "prediction_window_days": unique_dates,
        "summary": {
            "total_stations": int(total_stations),
            "total_workers": int(total_workers),
            "avg_daily_absentees": round(float(avg_daily_absentees), 2),
            "days_with_critical_alerts": int(critical_days),
            "overall_avg_capacity_pct": round(float(overall_avg_cap), 2),
            "busiest_absence_day": str(busiest),
            "highest_risk_station": str(highest_risk),
        },
        "shift_breakdown": shift_breakdown,
        "station_groups": station_groups,
        "weekly_trend": weekly_trend,
    }
