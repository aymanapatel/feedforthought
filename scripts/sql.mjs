import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync, unlinkSync } from 'node:fs'
export const q = (v) =>
  v == null ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replaceAll("'", "''") + "'"
export function execute(sql, remote = false) {
  mkdirSync('.wrangler', { recursive: true })
  const path = '.wrangler/load-' + process.pid + '.sql'
  writeFileSync(path, sql)
  try {
    execFileSync(
      'wrangler',
      ['d1', 'execute', 'DB', remote ? '--remote' : '--local', '--yes', '--file', path],
      { stdio: ['ignore', 'pipe', 'inherit'] },
    )
  } finally {
    unlinkSync(path)
  }
}
