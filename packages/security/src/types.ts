/** Status of a file relative to its baseline hash. */
export type IntegrityStatus = 'ok' | 'modified' | 'new' | 'deleted'

/** Result for a single file from an integrity check. */
export interface IntegrityEntry {
  file_path: string
  status: IntegrityStatus
  old_hash: string | null
  new_hash: string | null
}

/** Summary returned by createBaseline(). */
export interface BaselineResult {
  files_processed: number
  target_dir: string
}

/** Inputs to the composite security score calculator (pure function). */
export interface ScoreInput {
  /** Score component from scan findings. 0-100. */
  scanScore?: number
  /** Score component from file integrity. 0-100. */
  integrityScore?: number
  /** Score component from prompt guard effectiveness. 0-100. */
  guardScore?: number
  /** Score component from budget adherence. 0-100. */
  budgetScore?: number
}

/** Severity deduction points per finding. */
export interface SeverityDeductions {
  critical: number
  high: number
  medium: number
  low: number
}
