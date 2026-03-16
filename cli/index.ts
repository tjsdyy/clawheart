#!/usr/bin/env node
import { readdirSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn, execSync, type ChildProcess } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PACKAGES_DIR = resolve(__dirname, '../../packages')

// ---------------------------------------------------------------------------
// Auto-discover packages with `clawheart` manifest in package.json
// ---------------------------------------------------------------------------

interface PkgManifest {
  name: string
  description: string
  kind: 'library' | 'service'
}

function discoverPackages(): Map<string, PkgManifest> {
  const result = new Map<string, PkgManifest>()
  try {
    for (const entry of readdirSync(PACKAGES_DIR, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      try {
        const raw = JSON.parse(
          readFileSync(resolve(PACKAGES_DIR, entry.name, 'package.json'), 'utf-8'),
        )
        if (raw.clawheart) {
          result.set(entry.name, raw.clawheart as PkgManifest)
        }
      } catch { /* skip */ }
    }
  } catch { /* skip */ }
  return result
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

async function cmdScan(args: string[]): Promise<void> {
  const { ScanEngine } = await import('@clawheart/scanner')
  const targetDir = resolve(args[0] ?? '.')

  console.log(`[clawheart] Scanning ${targetDir} ...`)
  const engine = new ScanEngine({ targetDir })
  const result = engine.scan()

  console.log(`[clawheart] Scanned ${result.filesScanned} files in ${result.duration}ms`)
  console.log(`[clawheart] Found ${result.findings.length} findings`)

  if (result.findings.length === 0) {
    console.log('[clawheart] No threats detected.')
    return
  }

  const counts: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 }
  for (const f of result.findings) counts[f.severity] = (counts[f.severity] ?? 0) + 1

  console.log('\n  Severity breakdown:')
  for (const [sev, n] of Object.entries(counts)) {
    if (n > 0) console.log(`    ${sev.toUpperCase().padEnd(10)} ${n}`)
  }

  console.log('\n  Top findings:')
  for (const f of result.findings.slice(0, 10)) {
    console.log(`    [${f.severity.toUpperCase()}] ${f.file_path}:${f.line_number} — ${f.pattern_name}`)
    console.log(`           ${f.description}`)
  }
  if (result.findings.length > 10) {
    console.log(`    ... and ${result.findings.length - 10} more`)
  }
}

async function cmdGuard(args: string[]): Promise<void> {
  const { PromptGuard } = await import('@clawheart/prompt-guard')
  const text = args.join(' ')
  if (!text) {
    console.error('[clawheart] Usage: clawheart guard <prompt-text>')
    process.exit(1)
  }

  const guard = new PromptGuard('high')
  const result = guard.check(text)

  if (result.blocked) {
    console.log(`[clawheart] BLOCKED — severity: ${result.severity}`)
    for (const m of result.matches) console.log(`  - ${m.description} (${m.category})`)
    process.exit(2)
  } else if (result.matches.length > 0) {
    console.log(`[clawheart] FLAGGED — ${result.matches.length} match(es), below threshold`)
    for (const m of result.matches) console.log(`  - ${m.description} (${m.severity})`)
  } else {
    console.log('[clawheart] ALLOWED — no threats detected')
  }
}

function spawnService(label: string, cmd: string, args: string[], cwd?: string): ChildProcess {
  console.log(`[clawheart] Starting ${label} ...`)
  const child = spawn(cmd, args, { stdio: 'inherit', cwd, env: { ...process.env } })
  child.on('error', (err) => console.error(`[clawheart] ${label} error: ${err.message}`))
  child.on('exit', (code) => console.log(`[clawheart] ${label} exited (${code})`))
  return child
}

async function cmdGateway(args: string[]): Promise<void> {
  const action = args[0] ?? 'status'
  const port = process.env.OPENCLAW_GATEWAY_PORT ?? '18791'

  if (action === 'start') {
    const bin = resolve(PACKAGES_DIR, 'gateway/dist/index.js')
    const child = spawnService('gateway', 'node', [bin])
    await new Promise<void>((res) => {
      const cleanup = () => { child.kill('SIGTERM'); res() }
      process.on('SIGINT', cleanup)
      process.on('SIGTERM', cleanup)
    })
  } else if (action === 'status') {
    try {
      const r = await fetch(`http://localhost:${port}/health`)
      console.log(r.ok ? `[clawheart] Gateway running on :${port}` : `[clawheart] Gateway returned ${r.status}`)
    } catch {
      console.log(`[clawheart] Gateway not running (:${port})`)
    }
  } else {
    console.error('  Usage: clawheart gateway start|status')
    process.exit(1)
  }
}

async function cmdDashboard(args: string[]): Promise<void> {
  const action = args[0] ?? 'status'
  const dir = resolve(PACKAGES_DIR, 'dashboard')

  if (action === 'start') {
    const child = spawnService('dashboard', 'npx', ['next', 'dev', '--port', '3000'], dir)
    await new Promise<void>((res) => {
      const cleanup = () => { child.kill('SIGTERM'); res() }
      process.on('SIGINT', cleanup)
      process.on('SIGTERM', cleanup)
    })
  } else if (action === 'open') {
    try { execSync('open http://localhost:3000') } catch { console.log('[clawheart] Open http://localhost:3000') }
  } else {
    console.error('  Usage: clawheart dashboard start|open')
    process.exit(1)
  }
}

async function cmdSecurity(args: string[]): Promise<void> {
  const { createBaseline, checkIntegrity, calculateScore } = await import('@clawheart/security')
  const action = args[0] ?? 'score'

  if (action === 'score') {
    console.log(`[clawheart] Security Score: ${calculateScore()}/100`)
  } else if (action === 'baseline') {
    const targetDir = resolve(args[1] ?? '.')
    console.log(`[clawheart] Creating baseline for ${targetDir} ...`)
    const { baseline, result } = createBaseline(targetDir)
    console.log(`[clawheart] ${result.files_processed} files hashed`)
    const entries = checkIntegrity(targetDir, baseline)
    const ok = entries.filter((e) => e.status === 'ok').length
    const mod = entries.filter((e) => e.status === 'modified').length
    console.log(`  OK: ${ok}  Modified: ${mod}  New: ${entries.filter((e) => e.status === 'new').length}  Deleted: ${entries.filter((e) => e.status === 'deleted').length}`)
  } else {
    console.error('  Usage: clawheart security score|baseline [dir]')
    process.exit(1)
  }
}

async function cmdList(): Promise<void> {
  const pkgs = discoverPackages()
  console.log('[clawheart] Installed capabilities:\n')
  for (const [dir, m] of pkgs) {
    console.log(`  ${m.name.padEnd(22)} ${m.kind.padEnd(10)} ${m.description}`)
  }
  if (pkgs.size === 0) console.log('  (none)')
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const COMMANDS: Record<string, string> = {
  scan:      'Scan a directory for security threats',
  guard:     'Check a prompt for injection attacks',
  gateway:   'Start or query the API gateway',
  dashboard: 'Start or open the dashboard',
  security:  'Security score / file integrity baseline',
  list:      'List installed OpenClaw capabilities',
}

function printHelp(): void {
  console.log('OpenClaw Security Shield\n')
  console.log('Usage: clawheart <command> [options]\n')
  for (const [cmd, desc] of Object.entries(COMMANDS)) {
    console.log(`  ${cmd.padEnd(14)} ${desc}`)
  }
  console.log()
}

const [command, ...args] = process.argv.slice(2)

if (!command || command === 'help' || command === '-h' || command === '--help') {
  printHelp()
} else {
  const run = { scan: cmdScan, guard: cmdGuard, gateway: cmdGateway, dashboard: cmdDashboard, security: cmdSecurity, list: cmdList }[command]
  if (!run) { console.error(`[clawheart] Unknown command: ${command}`); printHelp(); process.exit(1) }
  run(args).catch((e: Error) => { console.error(`[clawheart] ${e.message}`); process.exit(1) })
}
