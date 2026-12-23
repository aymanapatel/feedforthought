import { catalogue } from './catalog.mjs'
import { normalize, download } from '../worker/feeds.ts'
import { writeFileSync } from 'node:fs'
import { execute, q } from './sql.mjs'
const feeds = catalogue(process.argv.slice(2).find((x) => !x.startsWith('--')))
const out = [],
  articles = []
async function check() {
  while (feeds.length) {
    const s = feeds.shift()
    const row = {
      slug: s.slug,
      url: s.url,
      status: s.error ? 'invalid' : 'healthy',
      error: s.error,
      checkedAt: new Date().toISOString(),
    }
    if (!s.error)
      try {
        const { entries } = await download(s)
        if (process.argv.includes('--snapshot'))
          for (const entry of entries) {
            const a = normalize(s, entry)
            if (a) articles.push(a)
          }
      } catch (e) {
        row.error = e.message
        row.status = /HTTP (404|410)$/.test(e.message) ? 'dead' : 'error'
      }
    out.push(row)
    if (out.length % 50 === 0) console.log('Checked', out.length)
    await new Promise((r) => setTimeout(r, 250))
  }
}
await Promise.all(Array.from({ length: 4 }, check))
console.log(
  Object.fromEntries(
    [...new Set(out.map((r) => r.status))].map((k) => [k, out.filter((r) => r.status === k).length]),
  ),
)
writeFileSync('data/validation.json', JSON.stringify(out, null, 2))
if (process.argv.includes('--local') || process.argv.includes('--remote'))
  execute(
    out
      .map(
        (r) =>
          'UPDATE sources SET status=' +
          q(r.status) +
          ',error=' +
          q(r.error) +
          ',checkedAt=' +
          q(r.checkedAt) +
          ',lastSuccess=' +
          (r.status === 'healthy' ? q(r.checkedAt) : 'lastSuccess') +
          ' WHERE slug=' +
          q(r.slug) +
          ' AND url=' +
          q(r.url) +
          ';',
      )
      .join('\n'),
    process.argv.includes('--remote'),
  )

if (process.argv.includes('--snapshot')) {
  const items = articles.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  const pick = (match, n) => items.filter(match).slice(0, n)
  const selected = [
    ...new Map(
      [
        ...pick((a) => !a.release && !a.security && a.category !== 'Community', 120),
        ...pick((a) => a.category === 'Community', 24),
        ...pick((a) => a.sourceSlug === 'hacker-news' || a.sourceSlug === 'lobsters', 24),
        ...pick((a) => a.security, 36),
        ...pick((a) => a.release, 250),
        ...pick((a) => a.release && a.primaryTopic === 'Java', 30),
      ].map((a) => [a.id, a]),
    ).values(),
  ]
  writeFileSync(
    process.env.FFT_SNAPSHOT || 'data/snapshot.json',
    JSON.stringify({ items: selected, sources: out }),
  )
  console.log(selected.length, 'articles in local starter snapshot')
}
