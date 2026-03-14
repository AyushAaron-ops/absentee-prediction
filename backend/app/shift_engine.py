"""
shift_engine.py — Pure date-math functions for shift rotation.
NO database imports. All DB access must happen in crud.py or routers.
"""
from datetime import date, timedelta
from typing import List, Dict, Any


def get_shift_for_date(
    target_date: date,
    original_shift: int,
    rotation_rules: List[Dict[str, Any]],
    cycle_weeks: int,
    reference_monday: date,
) -> int:
    """
    Given a date and an employee's original shift assignment,
    return which shift they actually work that week.
    """
    days_elapsed = (target_date - reference_monday).days
    if days_elapsed < 0:
        # Before reference week: no rotation rule, return original
        return original_shift

    weeks_elapsed = days_elapsed // 7
    week_in_cycle = (weeks_elapsed % cycle_weeks) + 1  # 1-based

    for rule in rotation_rules:
        if rule["week_number"] == week_in_cycle and rule["from_shift"] == original_shift:
            return rule["to_shift"]

    return original_shift


def get_all_shifts_for_date_range(
    start: date,
    end: date,
    rotation_rules: List[Dict[str, Any]],
    cycle_weeks: int,
    num_shifts: int,
    reference_monday: date,
) -> Dict[date, Dict[int, int]]:
    """
    Returns {date: {original_shift_num: actual_shift_num}} for every date in [start, end].
    """
    result: Dict[date, Dict[int, int]] = {}
    current = start
    while current <= end:
        day_map: Dict[int, int] = {}
        for original in range(1, num_shifts + 1):
            actual = get_shift_for_date(
                current, original, rotation_rules, cycle_weeks, reference_monday
            )
            day_map[original] = actual
        result[current] = day_map
        current += timedelta(days=1)
    return result


def compute_shift_from_rotation(
    attendance_date: date,
    employee_original_shift: int,
    rules: List[Dict[str, Any]],
    cycle_weeks: int,
    reference_monday: date,
) -> int:
    """
    Used during import to tag each row's shift_number based on rotation.
    Alias for get_shift_for_date with clearer naming for import context.
    """
    return get_shift_for_date(
        attendance_date, employee_original_shift, rules, cycle_weeks, reference_monday
    )


def get_week_in_cycle(target_date: date, cycle_weeks: int, reference_monday: date) -> int:
    """Return 1-based week number within the rotation cycle for a given date."""
    days_elapsed = (target_date - reference_monday).days
    if days_elapsed < 0:
        return 1
    weeks_elapsed = days_elapsed // 7
    return (weeks_elapsed % cycle_weeks) + 1


def get_week_of_month(d: date) -> int:
    """Return which week of the month a date falls in (1-5)."""
    day = d.day
    if day <= 7:
        return 1
    elif day <= 14:
        return 2
    elif day <= 21:
        return 3
    elif day <= 28:
        return 4
    else:
        return 5


DAY_PATTERN_WEEKDAYS = {
    "MON-THU": {0, 1, 2, 3},          # Monday=0 ... Thursday=3
    "MON-FRI": {0, 1, 2, 3, 4},       # Monday=0 ... Friday=4
    "MON-SAT": {0, 1, 2, 3, 4, 5},    # Monday=0 ... Saturday=5
    "MON-SUN": {0, 1, 2, 3, 4, 5, 6}, # All 7 days
}


def get_working_dates_for_month(
    year: int,
    month: int,
    work_week_configs: List[Dict[str, Any]],
) -> List[date]:
    """
    Return a sorted list of working dates for the given year/month
    based on the per-week day_pattern configuration.

    work_week_configs: list of dicts with keys:
        week_of_month (1-5), working_days (4-7), day_pattern (str)
    """
    import calendar

    # Build lookup: week_of_month -> day_pattern
    pattern_map: Dict[int, str] = {}
    for cfg in work_week_configs:
        pattern_map[cfg["week_of_month"]] = cfg["day_pattern"]

    # Default to MON-FRI if no config found
    default_pattern = "MON-FRI"

    working_dates: List[date] = []
    days_in_month = calendar.monthrange(year, month)[1]

    for day_num in range(1, days_in_month + 1):
        d = date(year, month, day_num)
        wom = get_week_of_month(d)
        pattern = pattern_map.get(wom, default_pattern)
        allowed_weekdays = DAY_PATTERN_WEEKDAYS.get(pattern, DAY_PATTERN_WEEKDAYS["MON-FRI"])
        if d.weekday() in allowed_weekdays:
            working_dates.append(d)

    return sorted(working_dates)


def get_working_dates_for_range(
    start: date,
    end: date,
    work_week_configs_by_month: Dict[tuple, List[Dict[str, Any]]],
) -> List[date]:
    """
    Get all working dates between start and end using per-month configs.

    work_week_configs_by_month: {(year, month): [work_week_config_dicts]}
    """
    import calendar

    result: List[date] = []
    current = start
    while current <= end:
        key = (current.year, current.month)
        configs = work_week_configs_by_month.get(key, [])
        month_dates = get_working_dates_for_month(current.year, current.month, configs)
        for d in month_dates:
            if start <= d <= end:
                result.append(d)
        # Jump to first day of next month
        if current.month == 12:
            current = date(current.year + 1, 1, 1)
        else:
            current = date(current.year, current.month + 1, 1)

    return sorted(set(result))
