// ── Company / Shifts ──────────────────────────────────────────────────────────

export interface ShiftDefinition {
  shift_number: number
  shift_name: string
  start_time: string
  end_time: string
  headcount: number
}

export interface ShiftRotationRule {
  week_number: number
  from_shift: number
  to_shift: number
}

export interface CompanyConfig {
  id: number
  company_name: string
  industry?: string
  total_employees?: number
  num_shifts: number
  shift_cycle_weeks: number
  reference_monday: string
  created_at?: string
  updated_at?: string
  shifts: ShiftDefinition[]
  rotation_rules: ShiftRotationRule[]
}

export interface CompanySetupInput {
  company_name: string
  industry?: string
  total_employees?: number
  num_shifts: number
  shift_cycle_weeks: number
  reference_monday: string
  shifts: ShiftDefinition[]
  rotation_rules: ShiftRotationRule[]
}

// ── Work Week ─────────────────────────────────────────────────────────────────

export type DayPattern = 'MON-THU' | 'MON-FRI' | 'MON-SAT' | 'MON-SUN'

export interface WorkWeekEntry {
  week_of_month: number
  working_days: number
  day_pattern: DayPattern
}

export interface WorkWeekConfig {
  year: number
  month: number
  weeks: WorkWeekEntry[]
}

// ── Import ────────────────────────────────────────────────────────────────────

export interface ImportStatus {
  thresholds_loaded: boolean
  absences_loaded: boolean
  total_absence_records: number
  total_stations: number
  model_trained: boolean
  model_path?: string
}

export interface ImportResult {
  status: string
  records_imported?: number
  total_rows?: number
  inserted?: number
  skipped?: number
  errors?: number
  stations?: string[]
  timestamp: string
}

export interface FilePreview {
  columns: string[]
  total_rows: number
  preview: Record<string, unknown>[]
  detected_columns: Record<string, string>
  status: string
}

// ── Predictions ───────────────────────────────────────────────────────────────

export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | null

export interface HeatmapCell {
  station: string
  station_group?: string
  date: string
  shift_number: number
  shift_name: string
  absence_pct: number
  available: number
  required: number
  capacity_pct: number
  severity: Severity
  total_workers?: number
  risk_factors?: string
}

export interface HeatmapResponse {
  heatmap: HeatmapCell[]
  working_dates: string[]
  stations: string[]
  shifts: { shift_number: number; shift_name: string }[]
}

export interface CriticalStation {
  date: string
  station: string
  station_group?: string
  shift_number: number
  shift_name: string
  required: number
  available: number
  capacity_pct: number
  severity: string
  risk_factors: string
}

export interface CriticalResponse {
  critical: CriticalStation[]
  total: number
  threshold_pct: number
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export interface DashboardSummary {
  company_name: string
  prediction_window_days: number
  summary: {
    total_stations: number
    total_workers: number
    avg_daily_absentees: number
    days_with_critical_alerts: number
    overall_avg_capacity_pct: number
    busiest_absence_day: string
    highest_risk_station: string
  }
  shift_breakdown: {
    shift_name: string
    shift_number: number
    avg_absence_pct: number
  }[]
  station_groups: {
    group: string
    station_count: number
    avg_absence_pct: number
  }[]
  weekly_trend: {
    week: string
    avg_absence_pct: number
  }[]
}

// ── Model ─────────────────────────────────────────────────────────────────────

export interface ModelStatus {
  trained: boolean
  model_path?: string
  feature_columns_path?: string
  training_rows?: number
  last_trained?: string
  status: string
  job_id?: string
  error?: string
}

// ── Health ────────────────────────────────────────────────────────────────────

export interface HealthStatus {
  status: string
  database: string
  model_loaded: boolean
}
