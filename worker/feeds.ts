import { decodeHTML } from 'entities'
import type { Article, Source } from './types.ts'

type Entry = {
  title: string
  url: string
  date: string
  tags?: string[]
  summary?: string
  author?: string
  version?: string
  severity?: string
  discussionUrl?: string
  points?: number
  commentCount?: number
}

function clean(s = '', size = 420) {
  return decodeHTML(s.slice(0, 5000).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))
    .replace(/<[^>]{1,1000}>/g, ' ')
    .replace(/[\x00-\x1f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, size)
}
function field(block: string, tag: string) {
  return (
    block.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'))?.[1]?.trim() || ''
  )
}
function xml(text: string): Entry[] {
  if (!/<(?:rss|feed|rdf:RDF)\b/i.test(text.slice(0, 6000))) throw Error('Expected RSS or Atom')
  const entries: Entry[] = []
  for (const [block] of text.matchAll(/<(item|entry)\b[^>]*>[\s\S]*?<\/\1\s*>/gi)) {
    const compact = block.length > 24000 ? block.slice(0, 12000) + block.slice(-3000) : block
    const get = (tag: string) => field(compact, tag)
    const link = compact.match(
      /<link\b(?![^>]*rel=["'](?:self|enclosure)["'])[^>]*\bhref=["']([^"']+)["']/i,
    )?.[1]
    const author = get('author')
    entries.push({
      title: get('title'),
      tags: Array.from(compact.matchAll(/<category\b[^>]*\bterm=["']([^"']+)["']/gi), (m) => m[1]),
      url: clean(link || get('link') || get('guid'), 2048),
      date: get('published') || get('pubDate') || get('dc:date') || get('updated'),
      summary: get('summary') || get('description') || get('content') || get('content:encoded'),
      author: field(author, 'name') || get('dc:creator') || author,
    })
    if (entries.length === 10) break
  }
  if (!entries.length && (/<(?:item|entry)\b/i.test(text) || !/<\/(?:rss|feed|rdf:RDF)>/i.test(text)))
    throw Error('Incomplete XML feed')
  return entries
}

export function parseFeed(type: string, text: string): Entry[] {
  if (!/^\s*[[{]/.test(text)) return xml(text)
  const data = JSON.parse(text)
  const list = data.hits || data.vulnerabilities || data.items || data
  if (!Array.isArray(list)) throw Error('Unrecognized JSON feed')
  if (type === 'kev')
    return list
      .sort((a, b) => (a.dateAdded === b.dateAdded ? 0 : a.dateAdded < b.dateAdded ? 1 : -1))
      .slice(0, 12)
      .map((v) => ({
        title: v.cveID + ': ' + v.vulnerabilityName,
        summary: v.shortDescription + ' ' + v.requiredAction,
        date: v.dateAdded,
        url: 'https://nvd.nist.gov/vuln/detail/' + v.cveID,
        severity: 'Exploited',
      }))
  return (type === 'nvd' ? list.slice(-12) : list.slice(0, 12)).map((v): Entry => {
    if (type === 'nvd') {
      const c = v.cve,
        d = c.descriptions.find((d: { lang: string }) => d.lang === 'en')?.value || ''
      const score = c.metrics?.cvssMetricV40 || c.metrics?.cvssMetricV31 || c.metrics?.cvssMetricV30
      return {
        title: c.id + ': ' + d.slice(0, 130),
        summary: d,
        url: 'https://nvd.nist.gov/vuln/detail/' + c.id,
        date: /Z$|[+-]\d\d:\d\d$/.test(c.published) ? c.published : c.published + 'Z',
        severity: score?.[0].cvssData.baseSeverity,
      }
    }
    if (type === 'advisories')
      return {
        title: (v.cve_id || v.ghsa_id) + ': ' + v.summary,
        url: v.html_url,
        summary: v.description,
        date: v.published_at,
        severity: v.severity,
      }
    if (type === 'hn' || type === 'lobsters') {
      const hn = type === 'hn'
      const id = hn ? (v.objectID ?? v.id) : v.short_id
      const discussionUrl = hn
        ? /^\d+$/.test(String(id))
          ? 'https://news.ycombinator.com/item?id=' + id
          : undefined
        : typeof id === 'string' && /^[a-z0-9]+$/.test(id)
          ? 'https://lobste.rs/s/' + id
          : undefined
      return {
        title: v.title,
        url: v.url || discussionUrl || '',
        summary: hn ? v.story_text || v.text : v.description_plain || v.description,
        date: v.created_at || new Date(v.time * 1000).toISOString(),
        author: hn ? v.author || v.by : v.submitter_user,
        discussionUrl,
        points: hn ? (v.points ?? v.score) : v.score,
        commentCount: hn ? (v.num_comments ?? v.descendants) : v.comment_count,
      }
    }
    return {
      title: v.title,
      url: v.url || v.external_url,
      summary: v.description || v.summary || v.content_text,
      date: v.published_at || v.date_published,
      author: v.user?.name || v.author?.name,
    }
  })
}

function hash(s: string) {
  let a = 2166136261,
    b = 5381
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 16777619)
    b = Math.imul(b, 33) ^ s.charCodeAt(i)
  }
  return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36)
}
export function clusterKey(title: string) {
  const words = title.toLowerCase().replace(/\b(?:openjdk|jdk)\s*(?=\d)/g, 'java ')
  const identity = words.match(/\b(?:cve-\d{4}-\d{4,}|ghsa-[a-z0-9-]{14}|jep[: ]+\d{3,})\b/)?.[0]
  const version = words.match(
    /\b(java|python|rust|go|react|kotlin|node\.js|postgresql|spring boot|kubernetes|typescript|ruby|deno|angular) v?(\d+(?:\.\d+){0,3}(?:-(?:rc|beta|alpha)\.?\d*)?)\b/,
  )
  if (identity) return hash(identity)
  if (
    version &&
    (words === version[0] ||
      /\b(release[ds]?|ships|arrives|features|available|ga|announcing|availability|introducing|new)\b/.test(
        words,
      ))
  )
    return hash(version[1] + ':' + version[2])
  return hash(
    words
      .replace(/[^\p{L}\p{N}.]+/gu, ' ')
      .split(' ')
      .filter((w) => w && !/^(a|the|of|is|in|and|with|for|to|on|now|released|available)$/.test(w))
      .sort()
      .join(' ') || title,
  )
}
export function normalize(s: Source, e: Entry, now = Date.now()): Article | null {
  if (!e.title || !e.url) return null
  let link: URL
  try {
    link = new URL(e.url, s.url)
  } catch {
    return null
  }
  if (!/^https?:$/.test(link.protocol)) return null
  link.hash = ''
  for (const key of [...link.searchParams.keys()]) if (/^utm_|^ref$/.test(key)) link.searchParams.delete(key)
  const date = e.date ? Date.parse(e.date) : now
  if (!Number.isFinite(date) || date < now - 90 * 86400000 || date > now + 3600000) return null
  const raw = clean(e.title, 220)
  if (!raw) return null
  if (link.hostname === 'simonwillison.net') {
    const ai = /\b(?:ai|artificial intelligence|machine learning|llms?|large language models?|openai|anthropic|claude|chatgpt|gpt|gemini|coding[- ]agents?|vibe[- ]coding)\b/i
    if (ai.test(raw) || e.tags?.some((tag) => ai.test(tag))) return null
  }
  const security =
    s.category.toLowerCase() === 'security' ||
    ['advisories', 'nvd', 'kev'].includes(s.type) ||
    /\b(?:CVE-\d|GHSA-|security (?:advisory|patch|update)|vulnerability)/i.test(raw)
  const release = s.type === 'github'
  const version = release
    ? (e.version || decodeURIComponent(link.pathname.match(/\/(?:tag|tree)\/(.+)$/)?.[1] || '') || raw).slice(
        0,
        90,
      )
    : null
  const title = release && !raw.toLowerCase().includes(s.name.toLowerCase()) ? s.name + ' ' + raw : raw
  const topic = title.match(
    /\b(Java|Kotlin|JDK|OpenJDK|Spring Boot|Rust|Python|Go|React|TypeScript|PostgreSQL|Node\.js|Kubernetes|Docker|JavaScript|Linux|Redis|Ruby|Deno|PHP)\b/i,
  )?.[0]
  const inferred = s.name.match(
    /\b(PostgreSQL|Rust|Python|Kubernetes|TypeScript|Node\.js|Docker|SQLite|Go|Kotlin|JavaScript|React|Deno)\b/i,
  )?.[0]
  const primaryTopic = topic?.replace(/^(open)?jdk$/i, 'Java') || inferred || s.ecosystem || s.category
  const severity = e.severity?.toLowerCase() || null
  const score = security
    ? severity === 'critical' || severity === 'exploited'
      ? 86
      : 58
    : release
      ? /\d+\.0(?:\.0)?$/.test(version!)
        ? 68
        : 42
      : s.category === 'Community'
        ? 28
        : s.category === 'Independent Writers' || s.category === 'Engineering Blogs'
          ? 58
          : 54
  return {
    id: hash(s.slug + '|' + link.href),
    sourceSlug: s.slug,
    sourceName: s.name,
    domain: link.hostname,
    url: link.href,
    title,
    summary: clean(e.summary),
    author: clean(e.author, 100) || s.name,
    ...(e.discussionUrl && {
      discussionUrl: e.discussionUrl,
      points: Number.isSafeInteger(e.points) ? e.points : null,
      commentCount: Number.isSafeInteger(e.commentCount) ? e.commentCount : null,
    }),
    primaryTopic,
    topics: [...new Set([primaryTopic, s.ecosystem, s.category, security ? 'Security' : ''].filter(Boolean))],
    releaseProject: release ? s.name : null,
    releaseVersion: version,
    release,
    clusterId: clusterKey(release ? s.name + ' ' + version : title),
    relatedCount: 0,
    importanceScore: score,
    publishedAt: new Date(date).toISOString(),
    category: s.category,
    security,
    severity,
  }
}

export async function download(s: Source, now = Date.now()) {
  const target = new URL(s.url)
  if (s.type === 'nvd') {
    target.searchParams.set(
      'pubStartDate',
      new Date(
        Math.max(now - 6 * 3600000, s.lastSuccess ? Date.parse(s.lastSuccess) - 60000 : now - 30 * 60000),
      ).toISOString(),
    )
    target.searchParams.set('pubEndDate', new Date(now).toISOString())
  }
  const h = new Headers({ 'User-Agent': 'Feedforthought/1.0 (developer news aggregator)' })
  if (s.etag) h.set('If-None-Match', s.etag)
  if (s.modified) h.set('If-Modified-Since', s.modified)
  const signal = AbortSignal.timeout(12000)
  const res = await fetch(target, { headers: h, signal })
  if (res.status === 304) return { entries: [], etag: s.etag, modified: s.modified }
  if (!res.ok || !res.body) throw Error('HTTP ' + res.status)
  const reader = res.body.getReader(),
    decoder = new TextDecoder()
  let body = '',
    bytes = 0,
    count = 0
  const xmlFeed = !['kev', 'dev', 'nvd', 'advisories', 'hn', 'lobsters'].includes(s.type)
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.length
    const chunk = decoder.decode(value, { stream: true })
    body += chunk
    if (xmlFeed) count += chunk.match(/<\/(?:item|entry)>/gi)?.length || 0
    if (count >= 10 || bytes >= (s.type === 'kev' ? 4000000 : xmlFeed && !count ? 910000 : 512000)) {
      void reader.cancel()
      if (!xmlFeed) throw Error('JSON exceeds byte budget')
      break
    }
  }
  if (
    s.type === 'hn' &&
    target.hostname === 'hacker-news.firebaseio.com' &&
    Array.isArray(JSON.parse(body))
  ) {
    const stories = await Promise.all(
      JSON.parse(body)
        .slice(0, 5)
        .map(async (id: number) =>
          (
            await fetch('https://hacker-news.firebaseio.com/v0/item/' + Number(id) + '.json', { signal })
          ).json(),
        ),
    )
    body = JSON.stringify(stories.filter(Boolean))
  }
  const entries = parseFeed(s.type, body)
  if (entries.length && !entries.some((e) => e.title && e.url)) throw Error('Unrecognized feed entries')
  return { entries, etag: res.headers.get('etag'), modified: res.headers.get('last-modified') }
}
