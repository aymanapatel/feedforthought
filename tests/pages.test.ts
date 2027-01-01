import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { resolvePage, sitemap } from '../worker/pages.ts'
import { firstView, initialData, structuredData } from '../worker/html.ts'
import { feedParams, projectPage, sections, sectionPage } from '../src/pages.ts'

function database() {
  const raw = new DatabaseSync(':memory:')
  for (const f of readdirSync('migrations').sort()) raw.exec(readFileSync('migrations/' + f, 'utf8'))
  const prepare = (sql: string) => {
    const all = (...args: any[]) => ({ all: async () => ({ results: raw.prepare(sql).all(...args) }) })
    return { bind: all, ...all() }
  }
  const source = raw.prepare(
    'INSERT INTO sources(slug,name,category,ecosystem,type,url,repo) VALUES(?,?,?,?,?,?,?)',
  )
  source.run('react', 'React', 'Frameworks', 'JavaScript', 'github', 'https://example.org', 'facebook/react')
  source.run('empty', 'Empty', 'Tools', 'DevOps', 'github', 'https://example.org', 'a/b')
  source.run('blog', 'R&D Blog', 'News', 'Engineering', 'rss', 'https://example.org', '')
  source.run('gcp-feed', 'Other', 'News', 'Engineering', 'rss', 'https://example.org', '')
  source.run('aws-news', 'AWS News Blog', 'News', 'Engineering', 'rss', 'https://example.org', '')
  source.run('hacker-news', 'Hacker News', 'Community', 'Community', 'hn', 'https://example.org', '')
  const article = raw.prepare(
    "INSERT INTO articles(id,sourceSlug,sourceName,domain,url,title,summary,author,primaryTopic,topics,release,clusterId,importanceScore,publishedAt,category,security) VALUES(?,?,'x','x','https://example.org',?,'','',?,?,0,?,1,strftime('%Y-%m-%dT%H:%M:%fZ','now',?),'x',0)",
  )
  article.run('1', 'react', 'React 20', 'react', '["react","JavaScript","Frameworks"]', 'c1', '-1 day')
  article.run('2', 'blog', 'Post', 'Engineering', '["Engineering","News"]', 'c2', '-1 day')
  article.run('3', 'empty', 'Old', 'DevOps', '["DevOps"]', 'c3', '-100 days')
  return { prepare } as unknown as D1Database
}

test('every page in the navigation is known, so none is served as missing', () => {
  const nav = readFileSync('src/ui.tsx', 'utf8').match(/export const nav = \[([\s\S]*?)\] as const/)![1]
  const keys = [...nav.matchAll(/^\s*\['([^']+)'/gm)].map((m) => m[1])
  assert(keys.length > 5)
  for (const key of keys) assert(Object.hasOwn(sections, key), 'Add "' + key + '" to src/pages.ts')
})
test('section titles and descriptions are distinct and a sensible length', () => {
  const pages = Object.keys(sections).map(sectionPage)
  assert.equal(new Set(pages.map((p) => p.title)).size, pages.length)
  assert.equal(new Set(pages.map((p) => p.description)).size, pages.length)
  for (const p of pages) assert(p.title.length <= 70 && p.description.length <= 160, p.title)
})
test('addresses resolve to one canonical page and unknown ones to none', async () => {
  const db = database()
  for (const [path, canonical, index] of [
    ['/', '/', true],
    ['/security/', '/security', true],
    ['/brief', '/today', true],
    ['/saved', '/saved', false],
    ['/search', '/search', false],
    ['/project/react', '/project/react', true],
    ['/project/empty', '/project/empty', false],
    ['/project/gcp', '/project/gcp', true],
    ['/project/aws-news', '/project/aws-news', false],
    ['/project/hacker-news', '/community/hacker-news', true],
    ['/community/lobsters', '/community/lobsters', true],
    ['/topic/rust', '/topic/Rust', true],
    ['/topic/Spring%20Boot', '/topic/Spring%20Boot', true],
    ['/topic/Node.js', '/topic/Node.js', true],
    ['/topic/frameworks', '/topic/Frameworks', true],
    ['/topic/devops', '/topic/DevOps', true],
    ['/cluster/c1', '/cluster/c1', false],
  ] as const) {
    const page = await resolvePage(db, path)
    assert.equal(page?.path, canonical, path)
    assert.equal(page?.index, index, path)
  }
  for (const path of [
    '/nope',
    '/cluster',
    '/project',
    '/project/nope',
    '/project/aws',
    '/topic/nope',
    '/cluster/nope',
    '/community/nope',
    '/security/extra',
    '/project/react/extra',
    '/constructor',
    '/%E0%A4%A',
    '/wp-login.php',
  ])
    assert.equal(await resolvePage(db, path), null, path)
  assert.match((await resolvePage(db, '/project/react'))!.title, /^React releases/)
  assert.equal((await resolvePage(db, '/project/aws-news'))!.heading, 'AWS')
})
test('the sitemap lists indexable pages that have recent stories', async () => {
  const res = await sitemap(database())
  assert.match(res.headers.get('content-type')!, /xml/)
  const xml = await res.text()
  const listed = [...xml.matchAll(/<loc>https:\/\/www\.feedforthought\.tech([^<]*)</g)].map((m) => m[1])
  assert.equal(new Set(listed).size, listed.length)
  for (const path of [
    '/',
    '/security',
    '/project/react',
    '/project/blog',
    '/topic/React',
    '/topic/Frameworks',
  ])
    assert(listed.includes(path), path)
  for (const path of [
    '/saved',
    '/search',
    '/cluster',
    '/project/empty',
    '/topic/DevOps',
    '/community/hacker-news',
  ])
    assert(!listed.includes(path), path)
  assert.match(xml, /project\/react<\/loc><lastmod>\d{4}-/)
})

test('the first view and embedded data cannot be broken out of by a story', () => {
  const nasty = '</script><img src=x onerror=alert(1)>"&'
  const article = {
    title: nasty,
    summary: nasty,
    url: 'javascript:alert(1)',
    sourceSlug: 'a/b"',
    sourceName: nasty,
    publishedAt: '2026-01-02T00:00:00Z',
  } as any
  const html = firstView(sectionPage('latest'), { articles: [article] })
  assert(!/<img|<script|javascript:/i.test(html), html)
  assert.match(html, /<h1>Latest news<\/h1>/)
  assert.match(html, /Jan 2, 2026/)
  const data = initialData({ key: 'k', articles: [article], hasMore: false })
  assert.equal(data.match(/<\/script>/g)?.length, 1)
  const parsed = JSON.parse(data.replace(/^<script[^>]*>|<\/script>$/g, ''))
  assert.deepEqual(parsed, { key: 'k', articles: [article], hasMore: false })
  assert.equal(initialData({}), '')
  assert.match(firstView(null, {}), /<h1>Page not found<\/h1>/)
})
test('structured data is valid and leads back to the home page', () => {
  const page = projectPage({
    slug: 'x',
    name: '</script>',
    category: 'Tools',
    ecosystem: 'Go',
    type: 'github',
  })
  const html = structuredData(page)
  assert.equal(html.match(/<\/script>/g)?.length, 1)
  const graph = JSON.parse(html.replace(/^<script[^>]*>|<\/script>$/g, ''))['@graph']
  const trail = graph.find((n: any) => n['@type'] === 'BreadcrumbList').itemListElement
  assert.deepEqual(
    trail.map((t: any) => t.item.replace('https://www.feedforthought.tech', '')),
    ['/', '/projects', '/project/x'],
  )
})
test('the first API request is the same on both sides', () => {
  assert.equal(feedParams('latest') + '', 'view=news&sort=&limit=24')
  assert.equal(feedParams('project', 'react') + '', 'view=project&sort=&limit=24&sourceSlug=react')
  assert.equal(feedParams('topic', 'Node.js') + '', 'view=latest&sort=&limit=24&topic=Node.js')
})
