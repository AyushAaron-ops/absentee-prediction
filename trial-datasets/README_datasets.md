# Trial Datasets

## How to generate

Make sure `pandas` and `openpyxl` are installed (they're included in the backend `requirements.txt`), then run:

```bash
cd trial-datasets
pip install pandas openpyxl   # if not already installed
python generate_trial_data.py
```

This creates two files in the same folder:

| File | Description |
|------|-------------|
| `sample_thresholds.xlsx` | 20 stations with minimum headcount per shift |
| `sample_absences.xlsx` | ~430,000 attendance rows for 200 employees across 2024 (Mon–Sat) |

---

## Column formats accepted

### Station threshold file (`sample_thresholds.xlsx`)

| Column role | Accepted names (case-insensitive) |
|------------|-----------------------------------|
| Station name | `station`, `workstation`, `work station`, `station code`, `code`, `work center`, `wc`, `id` |
| Min employees | `min employees`, `minimum`, `threshold`, `required`, `min per shift`, `headcount`, `number of technicians`, `number of technicians in 1 shift`, `min employees per shift` |

**Minimum viable file:**
```
Station | Min Employees Per Shift
WC01    | 4
WC02    | 7
...
```

### Historic absence file (`sample_absences.xlsx`)

| Column role | Accepted names (case-insensitive) |
|------------|-----------------------------------|
| Employee ID | `employee id`, `emp id`, `id`, `staff id`, `worker id`, `badge no`, `badge number`, `employee_id` |
| Employee name | `name`, `employee name`, `full name`, `staff name`, `emp name`, `employee_name` *(optional)* |
| Station | `station`, `workstation`, `department`, `work center`, `wc`, `work station` |
| Date | `date`, `attendance date`, `work date`, `day`, `attendance_date` |
| Absent flag | `absent`, `absence`, `present` *(inverted)*, `status`, `attendance`, `is_absent` |

**Absent value encoding** — all of these are understood:

| Means "absent" | Means "present" |
|---------------|-----------------|
| `1`, `True`, `Yes`, `Y`, `A` | `0`, `False`, `No`, `N`, `P` |
| `"absent"`, `"Absent"` | `"present"`, `"Present"` |
| `"leave"`, `"lwp"` | `"wo"`, `"working"` |

**Date formats** — these are all parsed correctly:
- `14-03-2024` (day-first, dash)
- `14/03/2024` (day-first, slash)
- `2024-03-14` (ISO)
- `03/14/2024` (US format)
- `14-Mar-2024` (text month)

---

## Substituting your own data

You can use any Excel file that has the columns above — column names don't need to match exactly, just one of the accepted variants. The importer will:

1. Auto-detect which column is which
2. Normalize absent/present values
3. Parse dates in multiple formats
4. Extract station group automatically from the station name prefix (e.g. `WC01` → group `WC`)

**Tips for your own data:**
- You don't need a "shift" column — the app assigns shifts based on your rotation configuration
- Stations in the absence file that don't exist in the threshold file will still be imported but won't trigger capacity alerts
- Re-uploading the same file is safe — duplicate rows (same employee + same date) are silently ignored

---

## Expected behavior after import

1. **Threshold file imported** → Stations appear in the heatmap Y-axis
2. **Absence file imported** → ML model trains automatically (~30 seconds for 400k rows)
3. **Dashboard loads** → Shows heatmap, KPI cards, trend charts, critical stations table for the next 30 working days
4. **Download Excel** → Export critical stations sorted by severity

If the ML model can't be trained (less than 100 rows), the app falls back to using each station's historical average absence rate. At zero history it uses a global 8% default.
