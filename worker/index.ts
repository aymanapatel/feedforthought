import { aiSources } from '../data/aiSources.ts'
import { aiReadings } from './ai.ts'
import { listSources, query, poll } from './db.ts'
import { SUMMARY_CRON, summarize } from './summaries.ts'
import type { Env, Article } from './types.ts'
import { resources, tools } from './mcpCatalog.ts'
const fields: Record<string, string[]> = {
  search_news: ['query'],
  get_story_cluster: ['clusterId'],
  get_release_radar: ['category'],
}
async function mcp(req: Request, db: D1Database) {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
  if (req.headers.get('origin') && req.headers.get('origin') !== new URL(req.url).origin)
    return new Response(null, { status: 403 })
  let msg
  try {
    msg = (await req.json()) as any
  } catch {
    return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
  }
  const { id, method, params: p = {} } = msg ?? {}
  const error = (code: number, message: string) =>
    Response.json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } })
  if (msg?.jsonrpc !== '2.0' || typeof method !== 'string') return error(-32600, 'Invalid request')
  if (id === undefined) return new Response(null, { status: 202 })
  const send = (result: unknown) => Response.json({ jsonrpc: '2.0', id, result })
  switch (method) {
    case 'initialize':
      return send({
        protocolVersion: ['2025-11-25', '2025-06-18', '2025-03-26'].includes(p.protocolVersion)
          ? p.protocolVersion
          : '2025-06-18',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'feedforthought', version: '1.0.0' },
      })
    case 'ping':
      return send({})
    case 'tools/list':
      return send({
        tools: Object.entries(tools).map(([name, description]) => ({
          name,
          description,
          inputSchema: {
            type: 'object',
            properties: {
              ...Object.fromEntries((fields[name] || []).map((k) => [k, { type: 'string' }])),
              limit: { type: 'integer', minimum: 1, maximum: 50 },
              offset: { type: 'integer', minimum: 0 },
            },
            required: name === 'get_release_radar' ? [] : fields[name] || [],
          },
        })),
      })
    case 'resources/list':
      return send({
        resources: Object.entries(resources).map(([uri, { name }]) => ({
          uri,
          name,
          mimeType: 'application/json',
        })),
      })
    case 'resources/templates/list':
      return send({ resourceTemplates: [] })
    case 'resources/read': {
      if (!Object.hasOwn(resources, p.uri)) return error(-32002, 'Unknown resource')
      const { view } = resources[p.uri as keyof typeof resources]
      const data = await query(db, new URLSearchParams({ view }))
      return send({ contents: [{ uri: p.uri, mimeType: 'application/json', text: JSON.stringify(data) }] })
    }
    case 'tools/call': {
      const a = p.arguments || {}
      if (!Object.hasOwn(tools, p.name)) return error(-32602, 'Unknown tool')
      if (
        p.name !== 'get_release_radar' &&
        fields[p.name]?.some((k) => typeof a[k] !== 'string' || !a[k].trim())
      )
        return error(-32602, 'Missing ' + fields[p.name][0])
      const page = new URLSearchParams({
        view:
          p.name === 'get_security_advisories'
            ? 'security'
            : p.name === 'get_release_radar'
              ? 'releases'
              : 'latest',
        q: a.query || '',
        category: a.category || '',
        clusterId: a.clusterId || '',
        limit: a.limit || 20,
        offset: a.offset || 0,
      })
      const data =
        p.name === 'list_sources'
          ? (await listSources(db)).slice(
              Math.max(0, Number(a.offset) || 0),
              Math.max(0, Number(a.offset) || 0) + Math.min(50, Number(a.limit) || 50),
            )
          : await query(db, page)
      return send({ content: [{ type: 'text', text: JSON.stringify(data) }] })
    }
    default:
      return error(-32601, 'Method not found')
  }
}
function syndicate(items: Article[], url: URL) {
  const atom = url.pathname === '/atom.xml'
  const esc = (s: string) =>
    s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const home = esc(url.origin)
  const self = esc(url.href)
  // Name the feed after its filters, so subscriptions can be told apart in a reader.
  const get = (k: string) => url.searchParams.get(k)?.slice(0, 120)
  const source = get('sourceSlug') && (items[0]?.sourceName || get('sourceSlug'))
  const filters = [source, get('topic'), get('category'), get('q')].filter(Boolean)
  const subject = filters.length ? filters : [get('view')].filter(Boolean)
  const title = esc(['Feedforthought', ...subject].join(': '))
  const entries = items
    .map((a) => {
      const name = '<title>' + esc(a.title) + '</title>',
        link = esc(a.url)
      return atom
        ? '<entry>' +
            name +
            '<id>urn:feedforthought:' +
            a.id +
            '</id><link href="' +
            link +
            '"/><updated>' +
            a.publishedAt +
            '</updated><author><name>' +
            esc(a.author) +
            '</name></author><summary>' +
            esc(a.summary) +
            '</summary></entry>'
        : '<item>' +
            name +
            '<guid isPermaLink="false">' +
            a.id +
            '</guid><link>' +
            link +
            '</link><description>' +
            esc(a.summary) +
            '</description><pubDate>' +
            new Date(a.publishedAt).toUTCString() +
            '</pubDate></item>'
    })
    .join('')
  const xml = atom
    ? '<feed xmlns="http://www.w3.org/2005/Atom"><title>' +
      title +
      '</title><id>' +
      (url.search ? self : home + '/') +
      '</id><link href="' +
      self +
      '" rel="self"/><updated>' +
      (items[0]?.publishedAt || new Date().toISOString()) +
      '</updated>' +
      entries +
      '</feed>'
    : '<rss version="2.0"><channel><title>' +
      title +
      '</title><description>Developer news and releases</description><link>' +
      home +
      '/</link>' +
      entries +
      '</channel></rss>'
  return new Response('<?xml version="1.0" encoding="UTF-8"?>' + xml, {
    headers: { 'Content-Type': 'application/' + (atom ? 'atom' : 'rss') + '+xml; charset=utf-8' },
  })
}
// Serve repeat GETs from this Cloudflare location's cache so they do not read D1.
async function cached(
  req: Request,
  ctx: ExecutionContext,
  seconds: number,
  make: () => Promise<Response>,
): Promise<Response> {
  if (req.method !== 'GET') return make()
  const cache = (caches as unknown as { default: Cache }).default
  const hit = await cache.match(req)
  // On a hit, the zone's Browser Cache TTL replaces max-age (four hours by default), so set it again.
  const res = hit ? new Response(hit.body, hit) : await make()
  res.headers.set('Cache-Control', 'public, max-age=' + seconds)
  if (hit) return res
  ctx.waitUntil(cache.put(req, res.clone()))
  return res
}
export default {
  async fetch(request: Request, { DB }: Env, ctx: ExecutionContext) {
    const url = new URL(request.url)
    switch (url.pathname) {
      case '/mcp':
        return mcp(request, DB)
      case '/api/ai': {
        const id = url.searchParams.get('source') ?? 'antaripa'
        const source = aiSources.find((blog) => blog.id === id)
        if (!source) return Response.json({ error: 'Unknown AI source' }, { status: 404 })
        return cached(request, ctx, 3600, () => aiReadings(source)).catch(() =>
          Response.json({ error: 'Reading list unavailable' }, { status: 502 }),
        )
      }
      case '/api/sources':
        return cached(request, ctx, 300, async () => Response.json({ sources: await listSources(DB) }))
      case '/api/articles':
        return cached(request, ctx, 60, async () => Response.json(await query(DB, url.searchParams)))
      case '/rss.xml':
      case '/atom.xml':
        return cached(request, ctx, 60, async () =>
          syndicate((await query(DB, url.searchParams)).articles, url),
        )
      default:
        return new Response('Not found', { status: 404 })
    }
  },
  async scheduled(event: ScheduledController, env: Env) {
    if (event.cron === SUMMARY_CRON) {
      const count = await summarize(env)
      console.log('Stories summarized:', count)
    } else await poll(env.DB)
  },
}
