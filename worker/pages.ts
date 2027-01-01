import { projectsFor } from '../src/companions.ts'
import {
  communityNames,
  communityPage,
  feedParams,
  missingPage,
  projectPage,
  SITE,
  sectionPage,
  sections,
  technologies,
  topicPage,
  type Page,
} from '../src/pages.ts'
import { cached } from './cache.ts'
import { listSources, query } from './db.ts'
import { firstView, initialData, structuredData, type Content } from './html.ts'
import type { Article, Env, Source } from './types.ts'

const oldest = () => new Date(Date.now() - 90 * 86400000).toISOString()
const rows = async <T>(db: D1Database, sql: string, ...args: string[]) =>
  (
    await db
      .prepare(sql)
      .bind(...args)
      .all<T>()
  ).results

/** Which page an address stands for, or null when there is none. */
export async function resolvePage(db: D1Database, pathname: string): Promise<Page | null> {
  let parts: string[]
  try {
    parts = pathname.replace(/\/$/, '').split('/').slice(1).map(decodeURIComponent)
  } catch {
    return null
  }
  const [part = 'latest', id, ...rest] = parts
  if (rest.length) return null
  if (id === undefined) {
    if (part === 'brief') return sectionPage('today')
    return Object.hasOwn(sections, part) && part !== 'cluster' ? sectionPage(part) : null
  }
  if (part === 'community') return Object.hasOwn(communityNames, id) ? communityPage(id) : null
  if (part === 'cluster') {
    const found = await rows(db, 'SELECT 1 FROM articles WHERE clusterId=? LIMIT 1', id)
    return found.length ? { ...sectionPage('cluster'), path: '/cluster/' + encodeURIComponent(id) } : null
  }
  if (part === 'project') {
    if (Object.hasOwn(communityNames, id)) return communityPage(id)
    const [source] = await rows<Source & { stories: number }>(
      db,
      'SELECT slug,name,category,ecosystem,type,repo,url,status,EXISTS(SELECT 1 FROM articles WHERE sourceSlug=slug AND publishedAt>=?) AS stories FROM sources WHERE slug=?',
      oldest(),
      id,
    )
    // Use the names the app shows, which differ from the feed's for cloud providers.
    if (source) {
      const shown = projectsFor([source]).find((p) => p.slug === id)
      return projectPage(shown ?? source, !!source.stories)
    }
    // A cloud provider without a feed of its own still has a page.
    if (!projectsFor([]).some((p) => p.slug === id)) return null
    const cloud = projectsFor(await listSources(db)).find((p) => p.slug === id)
    return cloud ? projectPage(cloud) : null
  }
  if (part === 'topic') {
    const known = technologies.find((t) => t.toLowerCase() === id.toLowerCase())
    if (known) return topicPage(known)
    const [group] = await rows<{ name: string }>(
      db,
      'SELECT CASE WHEN category=?1 COLLATE NOCASE THEN category ELSE ecosystem END AS name FROM sources WHERE category=?1 COLLATE NOCASE OR ecosystem=?1 COLLATE NOCASE LIMIT 1',
      id,
    )
    return group ? topicPage(group.name) : null
  }
  return null
}

/** The stories or projects on a page. Shares cached API responses with the app. */
async function loadContent(db: D1Database, ctx: ExecutionContext, url: URL, page: Page): Promise<Content> {
  if (!page.index || ['/ai', '/sources', '/mcp-info'].includes(page.path)) return {}
  const api = <T>(path: string, seconds: number, make: () => Promise<unknown>) =>
    cached(new Request(url.origin + path), ctx, seconds, async () => Response.json(await make())).then((r) =>
      r.json<T>(),
    )
  if (page.path === '/projects') {
    const { sources } = await api<{ sources: Source[] }>('/api/sources', 300, async () => ({
      sources: await listSources(db),
    }))
    return { sources: projectsFor(sources) as Source[] }
  }
  const [part, id] = url.pathname.split('/').slice(1).map(decodeURIComponent)
  const cloud = part === 'project' ? projectsFor([]).find((p) => p.slug === id) : undefined
  const key = feedParams(part === 'brief' ? 'today' : part || 'latest', id, cloud?.coverage) + '&offset=0'
  const result = await api<{ articles: Article[]; hasMore: boolean }>('/api/articles?' + key, 60, () =>
    query(db, new URLSearchParams(key)),
  )
  return { key, ...result }
}

/** Serve the app with the details of the page that was asked for. */
export async function servePage(
  request: Request,
  { DB, ASSETS }: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const url = new URL(request.url)
  const page = await resolvePage(DB, url.pathname).catch((e) => {
    // Without D1 the address cannot be checked. Serve the plain app and do not call it missing.
    console.error('Page lookup failed:', e)
    return undefined
  })
  if (page === null && /\.\w+$/.test(url.pathname)) {
    // A public file, unless the asset server fell back to the app.
    const file = await ASSETS.fetch(request)
    return file.headers.get('content-type')?.includes('text/html')
      ? new Response('Not found', { status: 404 })
      : file
  }
  // No validators: the file is the same for every page, but what is sent is not.
  const [app, content] = await Promise.all([
    ASSETS.fetch(new Request(url.origin + '/', { method: request.method })),
    page
      ? loadContent(DB, ctx, url, page).catch((e): Content => {
          console.error('Page content failed:', e)
          return {}
        })
      : {},
  ])
  if (page === undefined || !app.ok) return app
  const { title, description, path, index } = page ?? missingPage
  const set = (value: string) => ({
    element(e: Element) {
      e.setAttribute('content', value)
    },
  })
  const rewriter = new HTMLRewriter()
    .on('title', { element: (e) => void e.setInnerContent(title) })
    .on('meta[name="description"]', set(description))
    .on('meta[property="og:url"]', set(SITE + path))
    .on('meta[name="robots"]', set(index ? 'index, follow' : 'noindex, follow'))
    .on('link[rel="canonical"]', {
      element: (e) => void (page ? e.setAttribute('href', SITE + path) : e.remove()),
    })
    .on('#root', {
      element(e) {
        e.setInnerContent(firstView(page, content), { html: true })
        e.after(initialData(content), { html: true })
      },
    })
  if (page?.index)
    rewriter.on('head', { element: (e) => void e.append(structuredData(page), { html: true }) })
  // The home page keeps the share text written in index.html.
  if (page?.path !== '/')
    rewriter
      .on('meta[property="og:title"], meta[name="twitter:title"]', set(title))
      .on('meta[property="og:description"]', set(description))
  const res = rewriter.transform(new Response(app.body, { status: page ? 200 : 404, headers: app.headers }))
  res.headers.delete('etag')
  return res
}

/** Pages worth indexing that have something on them now. */
export async function sitemap(db: D1Database): Promise<Response> {
  const [sources, latest, topics] = await Promise.all([
    listSources(db),
    rows<{ slug: string; at: string }>(
      db,
      'SELECT sourceSlug AS slug, MAX(publishedAt) AS at FROM articles WHERE publishedAt>=? GROUP BY sourceSlug',
      oldest(),
    ),
    rows<{ name: string; at: string }>(
      db,
      'SELECT lower(value) AS name, MAX(publishedAt) AS at FROM articles, json_each(topics) WHERE publishedAt>=? GROUP BY lower(value)',
      oldest(),
    ),
  ])
  const byName = new Map(topics.map((t) => [t.name, t.at]))
  const names = new Set([...technologies, ...sources.flatMap((s) => [s.category, s.ecosystem])])
  const newest = new Map(latest.map((s) => [s.slug, s.at]))
  const urls = new Map<string, string | undefined>()
  for (const key of Object.keys(sections)) {
    const page = sectionPage(key)
    if (page.index) urls.set(page.path, undefined)
  }
  for (const slug of Object.keys(communityNames))
    if (newest.has(slug)) urls.set(communityPage(slug).path, newest.get(slug))
  for (const name of names) {
    const at = byName.get(name.toLowerCase())
    if (at) urls.set(topicPage(name).path, at)
  }
  for (const s of sources)
    if (newest.has(s.slug) && !Object.hasOwn(communityNames, s.slug))
      urls.set(projectPage(s).path, newest.get(s.slug))
  const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll("'", '&apos;')
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      [...urls]
        .map(
          ([path, at]) =>
            '<url><loc>' +
            escape(SITE + path) +
            '</loc>' +
            (at ? '<lastmod>' + at + '</lastmod>' : '') +
            '</url>',
        )
        .join('') +
      '</urlset>',
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  )
}
