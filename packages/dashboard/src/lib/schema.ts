import { getDb } from './db'

export function initSchema(): void {
  const db = getDb()

  db.exec(`
    CREATE TABLE IF NOT EXISTS scan_results (
      id              TEXT PRIMARY KEY,
      scan_type       TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'running', 'completed', 'failed')),
      target_dir      TEXT,
      total_files     INTEGER DEFAULT 0,
      files_scanned   INTEGER DEFAULT 0,
      findings_json   TEXT DEFAULT '[]',
      started_at      TEXT,
      completed_at    TEXT,
      duration_ms     INTEGER
    )
  `)

  db.exec(`
    CREATE TABLE IF NOT EXISTS file_baselines (
      file_path       TEXT PRIMARY KEY,
      sha256          TEXT NOT NULL,
      last_checked    TEXT,
      status          TEXT NOT NULL DEFAULT 'ok'
                      CHECK (status IN ('ok', 'modified', 'new', 'deleted'))
    )
  `)

  db.exec(`
    CREATE TABLE IF NOT EXISTS api_usage (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id      TEXT,
      skill_name      TEXT,
      model           TEXT,
      input_tokens    INTEGER DEFAULT 0,
      output_tokens   INTEGER DEFAULT 0,
      cost_usd        REAL DEFAULT 0.0,
      timestamp       TEXT
    )
  `)

  db.exec(`
    CREATE TABLE IF NOT EXISTS prompt_guard_logs (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp       TEXT,
      source          TEXT,
      attack_type     TEXT,
      severity        TEXT CHECK (severity IN ('low', 'medium', 'high', 'critical')),
      input_text      TEXT,
      matched_rule    TEXT,
      action          TEXT CHECK (action IN ('blocked', 'flagged', 'allowed')),
      details         TEXT
    )
  `)

  db.exec(`
    CREATE TABLE IF NOT EXISTS budget_config (
      key             TEXT PRIMARY KEY,
      value           TEXT
    )
  `)
}
