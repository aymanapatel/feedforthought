import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import worker from '../worker/index.ts'
import { poll, query } from '../worker/db.ts'
import { clusterKey, parseFeed, normalize } from '../worker/feeds.ts'

// Execute the actual migrations and parameterized D1 statements in isolated SQLite.
function database() {
  const raw = new DatabaseSync(':memory:')
  for (const f of readdirSync('migrations').sort()) raw.exec(readFileSync('migrations/' + f, 'utf8'))
  const db = {
    prepare(sql: string) {
      const stmt = raw.prepare(sql)
      return {
        bind(...args: any[]) {
          return { all: async () => ({ results: stmt.all(...args) }), run: () => stmt.run(...args) }
        },
        all: async () => ({ results: stmt.all() }),
      }
    },
    batch: async (statements: any[]) => statements.map((s) => s.run()),
  }
  return { raw, db: db as unknown as D1Database }
}
// Node has no Cache API. A miss every time keeps the other tests uncached.
const ctx = { waitUntil() {} } as unknown as ExecutionContext
const caches = {
  match: async (_: Request): Promise<Response | undefined> => undefined,
  put: async (_: Request, __: Response) => {},
}
Object.assign(globalThis, { caches: { default: caches } })
const base = {
  slug: 'source',
  name: 'Rust',
  type: 'github',
  category: 'Languages',
  ecosystem: 'Rust',
  url: 'https://github.com/rust-lang/rust/releases.atom',
} as any
test('RSS, GitHub Atom and JSON feed shapes normalize safely', () => {
  const [item] = parseFeed(
    'github',
    '<feed><entry><title>v1.90.0</title><link rel="self" href="wrong"/><link href="https://github.com/rust-lang/rust/releases/tag/v1.90.0?utm_source=news"/><author><name>Release Team</name></author><summary>&lt;p&gt;Updated&lt;/p&gt;</summary></entry></feed>',
  )
  const a = normalize(base, item)!
  assert.equal(a.releaseVersion, 'v1.90.0')
  assert.equal(a.author, 'Release Team')
  assert.equal(a.summary, 'Updated')
  assert.equal(a.url, 'https://github.com/rust-lang/rust/releases/tag/v1.90.0')
  assert.equal(a.clusterId, clusterKey('Announcing Rust 1.90.0'))
  assert.equal(normalize(base, { ...item, url: 'javascript:alert(1)' }), null)
  assert.equal(normalize(base, { ...item, date: '2001-01-01' }), null)
  assert.throws(() => parseFeed('rss', '<html>not a feed</html>'))
  const [rss] = parseFeed(
    'rss',
    '<rss><channel><item><title><![CDATA[Java &amp; Kotlin]]></title><link>/story</link></item></channel></rss>',
  )
  assert.equal(normalize({ ...base, type: 'rss' }, rss)?.title, 'Java & Kotlin')
  const [kev] = parseFeed(
    'kev',
    JSON.stringify({
      vulnerabilities: [{ dateAdded: '2026-01-01', cveID: 'CVE-2026-1234', vulnerabilityName: 'Example' }],
    }),
  )
  const [nvd] = parseFeed(
    'nvd',
    JSON.stringify({
      vulnerabilities: [
        {
          cve: {
            id: 'CVE-2026-1234',
            descriptions: [{ lang: 'en', value: 'Advisory' }],
            published: '2026-01-01T00:00:00',
          },
        },
      ],
    }),
  )
  assert.equal(clusterKey(kev.title), clusterKey(nvd.title))
  assert.equal(
    parseFeed('hn', '{"hits":[{"objectID":"123","title":"Story","created_at":"2026-01-01"}]}')[0].url,
    'https://news.ycombinator.com/item?id=123',
  )
})
test('community polls retain the original article, link to the discussion and refresh votes', async (t) => {
  const { db, raw } = database()
  const insert = raw.prepare(
    "INSERT INTO sources(slug,name,category,ecosystem,type,url,repo) VALUES(?,?,'Community','Community',?,?,'')",
  )
  insert.run('hacker-news', 'Hacker News', 'hn', 'https://hn.algolia.com/api/v1/search')
  insert.run('lobsters', 'Lobsters', 'lobsters', 'https://lobste.rs/hottest.json')
  const now = Date.now()
  const created_at = new Date(now - 5000).toISOString()
  let points = 12
  t.mock.method(globalThis, 'fetch', async (url: URL) =>
    url.hostname === 'lobste.rs'
      ? Response.json([
          {
            short_id: 'ab12',
            title: 'Question',
            url: null,
            created_at,
            description_plain: 'Details',
            submitter_user: 'alex',
            score: 4,
            comment_count: 0,
          },
        ])
      : Response.json({
          hits: [
            {
              objectID: '123',
              title: 'Story',
              url: 'https://example.org/story',
              author: 'sam',
              points,
              num_comments: 7,
              created_at,
            },
            { objectID: '124', title: 'Earlier', created_at: new Date(now - 30000).toISOString() },
          ],
        }),
  )
  await poll(db, now)
  const preview = await query(db, new URLSearchParams('view=community-highlights'))
  assert.equal(preview.articles.length, 2)
  const lobster = preview.articles.find((a) => a.sourceSlug === 'lobsters')!
  assert.equal(lobster.url, 'https://lobste.rs/s/ab12')
  assert.equal(lobster.author, 'alex')
  assert.equal(lobster.summary, 'Details')
  assert.equal(lobster.commentCount, 0)
  points = 22
  await poll(db, now + 16 * 60000)
  const hn = await query(db, new URLSearchParams('view=community&sourceSlug=hacker-news'))
  assert.equal(hn.articles.length, 2)
  assert.equal(hn.articles[0].points, 22)
  assert.equal(hn.articles[0].commentCount, 7)
  assert.equal(hn.articles[0].url, 'https://example.org/story')
  assert.equal(hn.articles[0].discussionUrl, 'https://news.ycombinator.com/item?id=123')
})
test('cron bounds work, groups equivalent stories, handles dead URLs, conditionals and expiry', async (t) => {
  const { db, raw } = database()
  for (const name of ['a', 'b', 'c', 'd'])
    raw
      .prepare(
        "INSERT INTO sources(slug,name,category,ecosystem,type,url,repo) VALUES(?,?,'News','Java','rss',?,'')",
      )
      .run(name, name, 'https://' + name + '.example.org/feed')
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: URL, opts: RequestInit) => {
    calls.push(url.hostname)
    if (url.hostname.startsWith('c.')) return new Response('', { status: 404 })
    if ((opts.headers as Headers).get('If-None-Match') === 'one') return new Response(null, { status: 304 })
    const title = url.hostname.startsWith('a.') ? 'Java 25 released' : 'JDK 25 reaches general availability'
    return new Response('<rss><item><title>' + title + '</title><link>/article</link></item></rss>', {
      headers: { etag: 'one' },
    })
  })
  const now = Date.now()
  await poll(db, now)
  assert.equal(calls.length, 3)
  assert.equal(raw.prepare("SELECT status FROM sources WHERE slug='c'").get()?.status, 'dead')
  const ranked = await query(db, new URLSearchParams('view=brief'))
  assert.equal(ranked.articles.length, 2)
  assert.equal(ranked.articles[0].relatedCount, 1)
  for (const [q, count] of [
    ['JDK', 1],
    ['availability jdk', 1],
    ['"jdk availability"', 0],
    ['"general availability"', 1],
    ['jdk kotlin', 0],
  ] as const)
    assert.equal((await query(db, new URLSearchParams({ q }))).articles.length, count, q)
  await poll(db, now + 16 * 60000)
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM articles').get()?.n, 3)
  await poll(db, now + 91 * 86400000)
  assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM articles').get()?.n, 0)
})
test('the six MCP tools and both resources are callable and syndication uses XML escaping', async () => {
  const { db, raw } = database()
  raw.exec(
    "INSERT INTO sources(slug,name,category,ecosystem,type,url,repo) VALUES('x','x','News','Java','rss','https://example.org','')",
  )
  raw.exec(
    "INSERT INTO articles(id,sourceSlug,sourceName,domain,url,title,summary,author,primaryTopic,topics,release,clusterId,importanceScore,publishedAt,category,security) VALUES('id','x','Example','example.org','https://example.org/a?b=1&c=2','Java & Kotlin','<text>','Author','Java','[]',0,'story',60,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'News',0)",
  )
  const request = (path: string, opts?: RequestInit) =>
    worker.fetch(new Request('https://example.org' + path, opts), { DB: db }, ctx)
  const rpc = async (method: string, params = {}) =>
    (
      await request('/mcp', {
        method: 'POST',
        body: JSON.stringify({ jsonrpc: '2.0', method, params, id: 42 }),
      })
    ).json()
  const {
    result: { tools },
  } = await rpc('tools/list')
  assert.equal(tools.length, 6)
  for (const { name } of tools) {
    const r = await rpc('tools/call', {
      name,
      arguments:
        name === 'search_news'
          ? { query: 'Java' }
          : name === 'get_story_cluster'
            ? { clusterId: 'story' }
            : {},
    })
    const result = JSON.parse(r.result.content[0].text)
    assert.equal(
      name === 'list_sources' ? result.length : result.articles.length,
      ['get_release_radar', 'get_security_advisories'].includes(name) ? 0 : 1,
    )
  }
  for (const uri of ['news://brief/today', 'news://releases/latest'])
    assert.equal((await rpc('resources/read', { uri })).result.contents[0].uri, uri)
  for (const path of ['/rss.xml', '/atom.xml'])
    assert.match(await (await request(path)).text(), /Java &amp; Kotlin/)
  for (const [path, title, count] of [
    ['/rss.xml?sourceSlug=x', 'Feedforthought: Example', 1],
    ['/atom.xml?topic=Java', 'Feedforthought: Java', 0],
    ['/rss.xml?view=releases', 'Feedforthought: releases', 0],
    ['/atom.xml?q=<b>%26', 'Feedforthought: &lt;b&gt;&amp;', 0],
  ] as const) {
    const xml = await (await request(path)).text()
    assert(xml.includes('<title>' + title + '</title>'), xml)
    assert.equal(xml.split('Java &amp; Kotlin').length - 1, count, path)
  }
  assert.match(
    await (await request('/atom.xml?view=news&sourceSlug=x')).text(),
    /href="https:\/\/example.org\/atom.xml\?view=news&amp;sourceSlug=x" rel="self"/,
  )
})

test('the six-column CSV handles quoting, AI exclusions, project exceptions and invalid URLs', async (t) => {
  const { catalogue } = await import('../scripts/catalog.mjs')
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const dir = mkdtempSync(tmpdir() + '/fft-test-')
  t.after(() => rmSync(dir, { recursive: true }))
  const path = dir + '/feeds.csv'
  writeFileSync(
    path,
    `category,name,ecosystem,feed_type,feed_url,github_repo
AI,OpenAI,General,rss,https://openai.com/blog/rss.xml,
AI,Other AI,General,rss,https://example.org/ai,
AI,Spring AI,Java,github_releases,,spring-projects/spring-ai
Libraries,LangChain4j,Java,github_tags,,langchain4j/langchain4j
AI,MCP,Java,github_releases,,modelcontextprotocol/java-sdk
News,"Quoted, blog",General,rss,bad url,`,
  )
  const rows = catalogue(path)
  assert.deepEqual(
    rows.map((r) => r.name),
    ['Spring AI', 'LangChain4j', 'MCP', 'Quoted, blog'],
  )
  assert.match(rows[1].url, /tags.atom$/)
  assert.equal(rows[3].status, 'invalid')
})

test('summary cron backfills, caches, checks IDs and retries incomplete batches without changing publisher text', async (t) => {
  const { db, raw } = database()
  const { SUMMARY_CRON } = await import('../worker/summaries.ts')
  const { summarize } = await import('../worker/summaries.ts')
  raw.exec(
    "INSERT INTO sources(slug,name,category,ecosystem,type,url,repo) VALUES('x','x','News','Java','rss','https://example.org','')",
  )
  const now = Date.now()
  const seed =
    raw.prepare(`INSERT INTO articles(id,sourceSlug,sourceName,domain,url,title,summary,author,primaryTopic,topics,release,clusterId,importanceScore,publishedAt,category,security)
 VALUES(?,'x','Example','example.org','https://example.org/','Java 25','From publisher','Author','Java','[]',0,?,60,?,'News',0)`)
  for (let i = 0; i < 17; i++) seed.run('id' + i, 'story' + i, new Date(now - i * 1000).toISOString())
  const calls: any[] = []
  const env = { DB: db, OPENROUTER_API_KEY: 'test-only' }
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    const body = JSON.parse(options.body as string)
    calls.push({ url, body, headers: options.headers, stories: JSON.parse(body.messages[1].content) })
    if (calls.length === 2) throw new DOMException('Timeout', 'TimeoutError')
    if (calls.length === 3) return new Response('', { status: 429 })
    const answers =
      calls.length === 1
        ? {
            id0: 'Java 25 is now available.',
            id1: '<div>Untrusted content</div>',
            id16: 'Not in batch. Do not save.',
          }
        : Object.fromEntries(
            calls.at(-1).stories.map(({ id }: any) => [id, 'Another Java 25 release summary.']),
          )
    return Response.json({ choices: [{ message: { content: JSON.stringify(answers) } }] })
  })
  await worker.scheduled({ cron: SUMMARY_CRON } as ScheduledController, { DB: db })
  assert.equal(calls.length, 0)
  await worker.scheduled({ cron: SUMMARY_CRON } as ScheduledController, env)
  assert.equal(calls[0].url, 'https://openrouter.ai/api/v1/chat/completions')
  assert.equal(calls[0].headers.Authorization, 'Bearer test-only')
  assert.equal(calls[0].body.model, 'openrouter/free')
  assert.equal(calls[0].stories.length, 16)
  assert(!JSON.stringify(calls[0].body).includes('test-only'))
  const result = await query(db, new URLSearchParams())
  assert.equal(result.articles[0].summary, 'Java 25 is now available.')
  assert.equal(result.articles[0].summarySource, 'openrouter')
  assert(result.articles.slice(1).every((a) => a.summary === 'From publisher'))
  assert.equal(raw.prepare("SELECT summary FROM articles WHERE id='id0'").get()?.summary, 'From publisher')
  for (const path of ['/rss.xml', '/atom.xml', '/api/articles']) {
    const text = await (await worker.fetch(new Request('https://example.org' + path), env, ctx)).text()
    assert.match(text, /Java 25 is now available/)
    assert.doesNotMatch(text, /test-only|summaryRetryAt|aiSummary/)
  }
  assert.equal(calls.length, 1)
  assert.equal(await summarize(env, now + 1000), 0)
  assert.deepEqual(
    calls[1].stories.map((a: any) => a.id),
    ['id16'],
  )
  assert.equal(await summarize(env, now + 30 * 60000), 0)
  assert.equal(await summarize(env, now + 60 * 60000), 16)
  assert.equal(await summarize(env, now + 90 * 60000), 0)
  assert.equal(calls.length, 4)
  assert(!calls[3].stories.some((a: any) => a.id === 'id0'))
})
test('repeat reads come from the cache, failures and MCP calls do not', async (t) => {
  const { db } = database()
  let reads = 0
  const counted = {
    ...db,
    prepare: (sql: string) => {
      reads++
      return db.prepare(sql)
    },
  } as D1Database
  const store = new Map<string, Response>()
  t.mock.method(caches, 'match', async (r: Request) => store.get(r.url)?.clone())
  t.mock.method(caches, 'put', async (r: Request, res: Response) => {
    // Cloudflare rewrites the browser lifetime of what it returns from the cache.
    res.headers.set('Cache-Control', 'public, max-age=14400')
    store.set(r.url, res)
  })
  const pending: Promise<unknown>[] = []
  const wait = { waitUntil: (p: Promise<unknown>) => pending.push(p) } as unknown as ExecutionContext
  const get = async (path: string, DB = counted, init?: RequestInit) => {
    const res = await worker.fetch(new Request('https://example.org' + path, init), { DB }, wait)
    await Promise.all(pending)
    return res
  }
  for (const [path, seconds] of [
    ['/api/sources', 300],
    ['/api/articles?view=news', 60],
    ['/api/articles?view=releases', 60],
    ['/rss.xml', 60],
    ['/atom.xml', 60],
  ] as const) {
    const before = reads
    const first = await get(path)
    assert.equal(first.headers.get('cache-control'), 'public, max-age=' + seconds)
    const body = await first.text()
    const second = await get(path)
    assert.equal(second.headers.get('cache-control'), 'public, max-age=' + seconds)
    assert.equal(await second.text(), body)
    assert.equal(reads, before + 1, path)
  }
  const size = store.size
  const broken = {
    prepare() {
      throw Error('D1 unavailable')
    },
  } as unknown as D1Database
  await assert.rejects(get('/api/articles?view=jdk', broken), /D1 unavailable/)
  const before = reads
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'list_sources' },
  })
  for (let i = 0; i < 2; i++) await get('/mcp', counted, { method: 'POST', body })
  assert.equal(reads, before + 2)
  assert.equal(store.size, size)
})

test('AI reading list resolves links independently of D1 and retries unavailable sources', async (t) => {
  const request = new Request('https://example.org/api/ai')
  const link = (href: string, topic: string) => `<a class="article-list-item" href="${href}">
    <span class="article-list-date">Dec 17, 2026</span>
    <span class="article-list-category">${topic}</span>
    <span class="article-list-title">Agents &amp; tools</span></a>`
  const page =
    link('/blogs/tools', 'Agents') +
    link('javascript:alert(1)', 'RAG') +
    link('/journal', 'Personal') +
    link('https://example.com/evals', 'Evals')
  const responses = [
    new Response('unavailable', { status: 503 }),
    new Response('<html/>'),
    new Response(page),
  ]
  t.mock.method(globalThis, 'fetch', async () => responses.shift()!)
  const read = () => worker.fetch(request, { DB: {} as D1Database }, ctx)
  assert.equal((await read()).status, 502)
  assert.equal((await read()).status, 502)
  const result = await read()
  assert.equal(result.headers.get('Cache-Control'), 'public, max-age=3600')
  assert.deepEqual(await result.json(), {
    items: [
      {
        title: 'Agents & tools',
        topic: 'Agents',
        date: 'Dec 17, 2026',
        url: 'https://antaripasaha.com/blogs/tools',
      },
      { title: 'Agents & tools', topic: 'Evals', date: 'Dec 17, 2026', url: 'https://example.com/evals' },
    ],
  })
})

test('AI journal accepts additional RSS and Atom sources with their own topics', async (t) => {
  const { aiSources } = await import('../data/aiSources.ts')
  const start = aiSources.length
  t.after(() => {
    aiSources.splice(start)
  })
  aiSources.push(
    { id: 'lab', type: 'atom', url: 'https://lab.example/feed', topic: 'Robotics' },
    { id: 'papers', type: 'rss', url: 'https://papers.example/feed', topic: 'Research' },
  )
  t.mock.method(
    globalThis,
    'fetch',
    async (url: URL) =>
      new Response(
        url.hostname === 'lab.example'
          ? '<feed><entry><title>Robots &amp; people</title><link href="/robots"/></entry></feed>'
          : '<rss><item><title>New study</title><link>https://papers.example/study</link></item></rss>',
      ),
  )
  const read = (id: string) =>
    worker.fetch(new Request('https://example.org/api/ai?source=' + id), { DB: {} as D1Database }, ctx)
  assert.equal((await read('unknown')).status, 404)
  assert.deepEqual(await (await read('lab')).json(), {
    items: [{ title: 'Robots & people', url: 'https://lab.example/robots', date: '', topic: 'Robotics' }],
  })
  assert.deepEqual(await (await read('papers')).json(), {
    items: [{ title: 'New study', url: 'https://papers.example/study', date: '', topic: 'Research' }],
  })
})

test('reading sections select matching headlines before pagination and keep the brief alias', async () => {
  const { db, raw } = database()
  raw.exec(
    "INSERT INTO sources(slug,name,category,ecosystem,type,url,repo) VALUES('x','x','News','Go','rss','https://example.org','')",
  )
  const insert = raw.prepare(`INSERT INTO articles
    (id,sourceSlug,sourceName,domain,url,title,summary,author,primaryTopic,topics,release,clusterId,importanceScore,publishedAt,category,security)
    VALUES(?,'x','Example','example.org','https://example.org/',?,'','','Go','[]',0,?,54,?,'News',0)`)
  const routes = ['postmortems', 'under-the-hood', 'deep-dives', 'evergreen']
  const titles = [
    'Outage report',
    'How we built a cache',
    'A deep dive into Go',
    'An introduction to Go',
    'Daily roundup',
  ]
  titles.forEach((title, i) =>
    insert.run(String(i), title, String(i), new Date(Date.now() - (4 - i) * 86400000).toISOString()),
  )
  const read = async (view: string) =>
    (await query(db, new URLSearchParams({ view, limit: '1' }))).articles.map((a) => a.title)
  for (const [i, route] of routes.entries()) assert.deepEqual(await read(route), [titles[i]])
  assert.deepEqual(await read('today'), [titles[4]])
  assert.deepEqual(await read('brief'), await read('today'))
})
