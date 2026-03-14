"""
generate_trial_data.py
======================
Run this script once to create sample Excel files for testing the app:
    python generate_trial_data.py

Outputs:
    sample_thresholds.xlsx  — 20 stations with minimum headcount per shift
    sample_absences.xlsx    — 1 year of daily attendance for 200 employees
"""

import random
import os
from datetime import date, timedelta

import pandas as pd

# ── Reproducibility ──────────────────────────────────────────────────────────
random.seed(42)

# ── Station definitions ───────────────────────────────────────────────────────
STATIONS = [
    ("WC01", 0), ("WC02", 4), ("WC03", 7), ("WC04", 5), ("WC05", 8),
    ("SA01", 3), ("SA02", 5), ("SA03", 2), ("SA04", 6), ("SA05", 4),
    ("CH01", 3), ("CH02", 2), ("CH03", 4), ("CH04", 1), ("CH05", 5),
    ("MN01", 6), ("MN02", 3), ("MN03", 8), ("MN04", 4), ("PAINT01", 2),
]

# ── Realistic name lists ──────────────────────────────────────────────────────
FIRST_NAMES = [
    "Aarav", "Arjun", "Aditya", "Vikram", "Rohan", "Siddharth", "Karan", "Nikhil",
    "Rahul", "Manish", "Suresh", "Ramesh", "Dinesh", "Ganesh", "Lokesh", "Rajesh",
    "Priya", "Anjali", "Deepa", "Kavitha", "Meena", "Sunita", "Anita", "Pooja",
    "Neha", "Swati", "Rekha", "Seema", "Geeta", "Jyoti", "Lakshmi", "Savita",
    "Mohammed", "Imran", "Farhan", "Salman", "Raza", "Asif", "Rizwan", "Zubair",
    "Samuel", "Daniel", "Michael", "Anthony", "Peter", "Joseph", "Thomas", "James",
    "Vijay", "Ajay", "Sanjay", "Vinay", "Uday", "Manoj", "Pankaj", "Anil",
    "Ravi", "Sunil", "Arun", "Varun", "Tarun", "Karun", "Barun", "Sharun",
    "Harsh", "Ritesh", "Mukesh", "Rakesh", "Mahesh", "Yogesh", "Nagesh", "Umesh",
    "Santosh", "Satish", "Girish", "Shirish", "Naresh", "Suresh", "Paresh", "Nilesh",
    "Piyush", "Ayush", "Aayush", "Yash", "Vikas", "Vivek", "Deepak", "Neeraj",
    "Gaurav", "Saurav", "Koushal", "Kushal", "Vishal", "Aniket", "Amol", "Ashok",
    "Bhavesh", "Chirag", "Dhruv", "Eklavya", "Farzan", "Gopal", "Hemant", "Ishaan",
]
LAST_NAMES = [
    "Sharma", "Verma", "Gupta", "Singh", "Kumar", "Patel", "Shah", "Joshi",
    "Mishra", "Pandey", "Tiwari", "Yadav", "Nair", "Menon", "Pillai", "Iyer",
    "Reddy", "Naidu", "Rao", "Murthy", "Krishnan", "Subramaniam", "Rajan", "Shetty",
    "Malhotra", "Kapoor", "Khanna", "Mehra", "Bose", "Das", "Dutta", "Banerjee",
    "Chatterjee", "Mukherjee", "Ghosh", "Roy", "Sengupta", "Chakraborty", "Choudhury",
    "Khan", "Sheikh", "Ansari", "Siddiqui", "Qureshi", "Malik", "Mirza", "Shaikh",
    "Thomas", "Mathew", "George", "John", "Joseph", "Abraham", "Xavier", "Fernandez",
]

def random_name():
    return f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"


# ── Festival dates ────────────────────────────────────────────────────────────
FESTIVAL_DATES_2024 = {
    date(2024, 1, 1), date(2024, 1, 14), date(2024, 1, 26),
    date(2024, 3, 25), date(2024, 4, 14), date(2024, 8, 15),
    date(2024, 10, 2), date(2024, 10, 31), date(2024, 11, 1), date(2024, 11, 15),
}

def is_near_festival(d: date, window: int = 2) -> bool:
    for off in range(-window, window + 1):
        if d + timedelta(days=off) in FESTIVAL_DATES_2024:
            return True
    return False


def absence_probability(d: date) -> float:
    base = 0.08
    if d.weekday() == 0:      # Monday
        base += 0.05
    if is_near_festival(d):
        base += 0.10
    if d.month in (6, 7, 8, 9):   # monsoon
        base += 0.03
    if d.day >= 22:               # late month
        base += 0.02
    return min(base, 0.40)


# ── Generate employees ────────────────────────────────────────────────────────
NUM_EMPLOYEES = 200
NUM_STATIONS = len(STATIONS)

employees = []
station_names = [s[0] for s in STATIONS]

for i in range(1, NUM_EMPLOYEES + 1):
    emp_id = f"EMP{i:03d}"
    emp_name = random_name()
    # Distribute across stations, favouring non-zero threshold ones
    station = station_names[(i - 1) % NUM_STATIONS]
    shift = 1 if i <= 100 else 2
    employees.append((emp_id, emp_name, station, shift))


# ── Generate attendance records ───────────────────────────────────────────────
start_date = date(2024, 1, 1)
end_date = date(2024, 12, 31)

records = []
current = start_date
while current <= end_date:
    # Mon–Sat only (weekday() 0–5)
    if current.weekday() <= 5:
        for emp_id, emp_name, station, shift in employees:
            prob = absence_probability(current)
            absent = random.random() < prob
            records.append({
                "Employee ID": emp_id,
                "Employee Name": emp_name,
                "Station": station,
                "Date": current.strftime("%d-%m-%Y"),
                "Absent": 1 if absent else 0,
            })
    current += timedelta(days=1)

# ── Write files ───────────────────────────────────────────────────────────────
script_dir = os.path.dirname(os.path.abspath(__file__))

# Thresholds
threshold_rows = [
    {"Station": s, "Min Employees Per Shift": t}
    for s, t in STATIONS
]
df_thresh = pd.DataFrame(threshold_rows)
thresh_path = os.path.join(script_dir, "sample_thresholds.xlsx")
df_thresh.to_excel(thresh_path, index=False, engine="openpyxl")
print(f"✓ Written {len(threshold_rows)} stations → {thresh_path}")

# Absences
df_abs = pd.DataFrame(records)
abs_path = os.path.join(script_dir, "sample_absences.xlsx")
df_abs.to_excel(abs_path, index=False, engine="openpyxl")
total = len(records)
absent_count = df_abs["Absent"].sum()
print(f"✓ Written {total:,} attendance records ({absent_count:,} absences, "
      f"{absent_count/total*100:.1f}% rate) → {abs_path}")
print()
print("Done! You can now import these files in the web app.")
print("  Threshold file: sample_thresholds.xlsx")
print("  Absence file:   sample_absences.xlsx")
