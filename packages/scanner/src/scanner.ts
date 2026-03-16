import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, extname } from 'node:path'
import type { Finding, ScanResult, ScanOptions } from '@clawheart/scanner/src/types.js'
import { THREAT_PATTERNS } from '@clawheart/scanner/src/patterns.js'

/** File extensions the scanner will inspect. */
const DEFAULT_EXTENSIONS = new Set([
  '.py', '.js', '.ts', '.jsx', '.tsx',
  '.sh', '.bash', '.zsh',
  '.yaml', '.yml',
  '.json',
  '.toml',
])

/** Hard safety limit to avoid reading huge blobs. */
const DEFAULT_MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB

export class ScanEngine {
  private targetDir: string
  private maxFileSize: number
  private extensions: Set<string>
  private onProgress?: (scanned: number, total: number) => void

  constructor(options: ScanOptions) {
    this.targetDir = options.targetDir
    this.maxFileSize = options.maxFileSize ?? DEFAULT_MAX_FILE_SIZE
    this.extensions = options.extensions ?? DEFAULT_EXTENSIONS
    this.onProgress = options.onProgress
  }

  /** Run a synchronous scan and return the results (no DB coupling). */
  scan(): ScanResult {
    const start = Date.now()

    const files = this.collectFiles(this.targetDir)
    const totalFiles = files.length
    const findings: Finding[] = []

    for (let i = 0; i < files.length; i++) {
      const fileFindings = this.scanFile(files[i])
      findings.push(...fileFindings)

      if (this.onProgress) {
        this.onProgress(i + 1, totalFiles)
      }
    }

    const duration = Date.now() - start

    return {
      findings,
      filesScanned: totalFiles,
      totalFiles,
      duration,
    }
  }

  /** Collect all scannable files under the given directory. */
  private collectFiles(dir: string): string[] {
    const result: string[] = []

    try {
      const entries = readdirSync(dir, { withFileTypes: true })
      for (const entry of entries) {
        const fullPath = join(dir, entry.name)
        if (entry.isDirectory()) {
          // Skip node_modules, .git, etc.
          if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') {
            continue
          }
          result.push(...this.collectFiles(fullPath))
        } else if (entry.isFile()) {
          if (this.extensions.has(extname(entry.name).toLowerCase())) {
            result.push(fullPath)
          }
        }
      }
    } catch {
      // Directory unreadable — skip
    }

    result.sort()
    return result
  }

  /** Apply every pattern to a single file. */
  private scanFile(filePath: string): Finding[] {
    try {
      const stat = statSync(filePath)
      if (stat.size > this.maxFileSize) return []

      const content = readFileSync(filePath, 'utf-8')
      const lines = content.split('\n')
      const relPath = relative(this.targetDir, filePath)
      const findings: Finding[] = []

      for (const pattern of THREAT_PATTERNS) {
        for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
          const match = pattern.pattern.exec(lines[lineIdx])
          if (match) {
            findings.push({
              file_path: relPath,
              line_number: lineIdx + 1,
              category: pattern.category,
              severity: pattern.severity,
              pattern_name: pattern.name,
              matched_text: match[0],
              context_lines: this.extractContext(lines, lineIdx),
              description: pattern.description,
            })
          }
        }
      }

      return findings
    } catch {
      // File unreadable — skip
      return []
    }
  }

  /** Return up to 1 line before and after the given index. */
  private extractContext(lines: string[], idx: number, window = 1): string[] {
    const start = Math.max(0, idx - window)
    const end = Math.min(lines.length, idx + window + 1)
    return lines.slice(start, end)
  }
}
