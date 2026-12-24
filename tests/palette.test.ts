import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'
import { canonical, catalogueEntries, highlight, rank } from '../src/palette.ts'

// The real catalogue, so ranking is checked against the names that compete with each other.
const sources = parse(readFileSync('data/sources.csv', 'utf8'), { columns: true, bom: true }).map(
  (r: any) => ({
    slug: r.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, ''),
    name: r.name,
    category: r.category,
    ecosystem: r.ecosystem,
    repo: r.github_repo,
    url: r.feed_url,
    type: r.feed_type,
    status: 'healthy',
  }),
)
const entries = catalogueEntries(sources)
const top = (q: string, kind?: string) =>
  rank(
    q,
    entries.filter((e) => !kind || e.kind === kind),
  )[0]?.entry.label

test('the palette ranks names, aliases, abbreviations and typos', () => {
  for (const [q, kind, label] of [
    ['react', 'source', 'React'],
    ['REACT', 'topic', 'React'],
    ['nextjs', 'source', 'Next.js'],
    ['next.js', 'source', 'Next.js'],
    ['k8s', 'topic', 'Kubernetes'],
    ['pg', 'topic', 'PostgreSQL'],
    ['js', 'topic', 'JavaScript'],
    ['golang', 'topic', 'Go'],
    ['hn', 'source', 'Hacker News'],
    ['spring sec', 'source', 'Spring Security'],
    ['security spring', 'source', 'Spring Security'],
    ['kuberentes', 'topic', 'Kubernetes'],
    ['postgers', 'topic', 'PostgreSQL'],
    ['aws', 'source', 'AWS'],
  ])
    assert.equal(top(q, kind), label, q)
  assert.equal(rank('zzzqqq', entries).length, 0)
  assert.equal(rank('   ', entries).length, 0)
  assert(
    rank('databases', entries).some((r) => r.entry.label === 'DuckDB'),
    'category words match',
  )
  assert(
    rank('react', entries).every((r) => r.score > 30),
    'typo guesses are dropped after a real match',
  )
})
test('every palette entry has a unique id and a destination', () => {
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length)
  assert(entries.every((e) => e.path))
  assert.equal(entries.find((e) => e.label === 'Hacker News')?.path, '/community/hacker-news')
  assert.equal(
    entries.find((e) => e.label === 'Spring Boot' && e.kind === 'topic')?.path,
    '/topic/Spring%20Boot',
  )
})
test('stories are searched by canonical name and matches are highlighted at word starts', () => {
  assert.equal(canonical('k8s'), 'Kubernetes')
  assert.equal(canonical(' rust async '), 'rust async')
  assert.deepEqual(highlight('Forgo Go 1.25', 'go'), [
    ['Forgo ', false],
    ['Go', true],
    [' 1.25', false],
  ])
  assert.deepEqual(highlight('React', ''), [['React', false]])
})
