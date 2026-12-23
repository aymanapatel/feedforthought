import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { q, execute } from './sql.mjs'
const csv = ['JVM Wire expanded sources.csv', 'data/JVM Wire expanded sources.csv', 'data/sources.csv'].find(
  (path) => existsSync(path),
)
const key = createHash('sha256').update(readFileSync(csv)).digest('hex')
const cache = '.wrangler/local-' + key + '.json'
const starter = 'data/snapshot.json'
const fresh =
  existsSync(starter) &&
  JSON.parse(readFileSync(starter, 'utf8')).sources.some(
    (s) => Date.parse(s.checkedAt) > Date.now() - 86400000 * 7,
  )
if (process.argv.includes('--refresh') || (!existsSync(cache) && (csv !== 'data/sources.csv' || !fresh))) {
  execFileSync(process.execPath, ['scripts/validate.mjs', csv, '--snapshot'], {
    stdio: 'inherit',
    env: { ...process.env, FFT_SNAPSHOT: cache },
  })
}
const { items, sources } = JSON.parse(readFileSync(existsSync(cache) ? cache : starter, 'utf8'))
const sql = sources.map(
  (r) =>
    'UPDATE sources SET status=' +
    q(r.status) +
    ',error=' +
    q(r.error) +
    ',checkedAt=' +
    q(r.checkedAt) +
    ',lastSuccess=' +
    (r.status === 'healthy' ? q(r.checkedAt) : 'NULL') +
    ' WHERE (checkedAt IS NULL OR checkedAt<' +
    q(r.checkedAt) +
    ') AND slug=' +
    q(r.slug) +
    ' AND url=' +
    q(r.url) +
    ';',
)
for (const a of items) {
  if (Date.parse(a.publishedAt) < Date.now() - 90 * 86400000) continue
  const { relatedCount, ...row } = a
  sql.push(
    'INSERT OR IGNORE INTO articles (' +
      Object.keys(row) +
      ') SELECT ' +
      Object.values(row).map((v) =>
        q(Array.isArray(v) ? JSON.stringify(v) : typeof v === 'boolean' ? Number(v) : v),
      ) +
      ' WHERE EXISTS(SELECT 1 FROM sources WHERE slug=' +
      q(a.sourceSlug) +
      ')' +
      (a.discussionUrl
        ? ' ON CONFLICT(id) DO UPDATE SET discussionUrl=excluded.discussionUrl,points=excluded.points,commentCount=excluded.commentCount,author=excluded.author,summary=excluded.summary WHERE articles.discussionUrl IS NULL'
        : '') +
      ';',
  )
}
execute(sql.join('\n'))
