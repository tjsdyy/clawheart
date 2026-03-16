/** Severity level for a threat finding. */
export type Severity = 'critical' | 'high' | 'medium' | 'low'

/** Threat category matching the Python engine categories. */
export type Category =
  | 'data_exfiltration'
  | 'system_modification'
  | 'crypto_mining'
  | 'code_execution'
  | 'backdoor'
  | 'obfuscation'

/** A single threat detection rule. */
export interface ThreatPattern {
  name: string
  category: Category
  severity: Severity
  pattern: RegExp
  description: string
}

/** A single finding from a scan. */
export interface Finding {
  file_path: string
  line_number: number
  category: Category
  severity: Severity
  pattern_name: string
  matched_text: string
  context_lines: string[]
  description: string
}

/** Result of a completed scan. */
export interface ScanResult {
  findings: Finding[]
  filesScanned: number
  totalFiles: number
  duration: number
}

/** Options for creating a ScanEngine instance. */
export interface ScanOptions {
  /** Directory to scan. */
  targetDir: string
  /** Maximum file size in bytes (default 5 MB). */
  maxFileSize?: number
  /** File extensions to scan (default: common code extensions). */
  extensions?: Set<string>
  /** Called as files are scanned for progress tracking. */
  onProgress?: (scanned: number, total: number) => void
}
