import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { IntegrityEntry, BaselineResult } from './types.js'

/** Read a file in 64 KiB chunks and return its SHA-256 hex digest. */
export function computeHash(filePath: string): string {
  const sha = createHash('sha256')
  try {
    const buf = readFileSync(filePath)
    sha.update(buf)
    return sha.digest('hex')
  } catch {
    return ''
  }
}

/** Walk a directory recursively and return all file paths. */
function walkDir(dir: string): string[] {
  const result: string[] = []
  try {
    const entries = readdirSync(dir, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') {
          continue
        }
        result.push(...walkDir(fullPath))
      } else if (entry.isFile()) {
        result.push(fullPath)
      }
    }
  } catch {
    // directory unreadable
  }
  return result
}

/**
 * Create a baseline of SHA-256 hashes for every file under `targetDir`.
 * Returns a Map of absolute file path → hash, plus a summary.
 */
export function createBaseline(targetDir: string): { baseline: Map<string, string>; result: BaselineResult } {
  const baseline = new Map<string, string>()
  const resolvedTarget = resolve(targetDir)

  try {
    statSync(resolvedTarget)
  } catch {
    return { baseline, result: { files_processed: 0, target_dir: targetDir } }
  }

  const files = walkDir(resolvedTarget)
  for (const fp of files) {
    const hash = computeHash(fp)
    if (hash) {
      baseline.set(resolve(fp), hash)
    }
  }

  return {
    baseline,
    result: { files_processed: baseline.size, target_dir: targetDir },
  }
}

/**
 * Compare the current filesystem state against a stored baseline.
 * Returns a list of entries indicating ok, modified, new, or deleted files.
 */
export function checkIntegrity(
  targetDir: string,
  baseline: Map<string, string>,
): IntegrityEntry[] {
  const resolvedTarget = resolve(targetDir)
  const results: IntegrityEntry[] = []

  try {
    statSync(resolvedTarget)
  } catch {
    return results
  }

  const currentFiles = new Set<string>()
  const files = walkDir(resolvedTarget)

  for (const fp of files) {
    const absPath = resolve(fp)
    currentFiles.add(absPath)

    const newHash = computeHash(absPath)
    if (!newHash) continue

    if (baseline.has(absPath)) {
      const oldHash = baseline.get(absPath)!
      results.push({
        file_path: absPath,
        status: newHash === oldHash ? 'ok' : 'modified',
        old_hash: oldHash,
        new_hash: newHash,
      })
    } else {
      results.push({
        file_path: absPath,
        status: 'new',
        old_hash: null,
        new_hash: newHash,
      })
    }
  }

  // Detect deleted files
  for (const [fpath, oldHash] of baseline) {
    if (!currentFiles.has(fpath)) {
      results.push({
        file_path: fpath,
        status: 'deleted',
        old_hash: oldHash,
        new_hash: null,
      })
    }
  }

  return results
}
