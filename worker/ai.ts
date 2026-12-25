import { decodeHTML } from 'entities'

const source = 'https://antaripasaha.com/blogs'

export type Reading = { title: string; topic: string; date: string; url: string }

export function parseReadings(html: string) {
  const items = new Map<string, Reading>()
  // Only the visible list uses these anchors. Next.js also embeds a copy in script data.
  for (const [, attrs, body] of html.matchAll(
    /<a\b([^>]*\bclass=["']article-list-item["'][^>]*)>([\s\S]*?)<\/a>/gi,
  )) {
    const href = attrs.match(/\bhref=["']([^"']+)["']/i)?.[1]
    if (!href) continue
    const url = URL.parse(decodeHTML(href), source)
    if (!url || url.protocol !== 'https:' || url.username || url.password) continue
    const field = (name: string) => {
      const match = body.match(new RegExp('class="article-list-' + name + '">([^<]+)<'))
      return decodeHTML(match?.[1] || '').trim()
    }
    const title = field('title')
    const topic = field('category')
    if (!title || !topic || /^(Personal|Thoughts)$/i.test(topic)) continue
    items.set(url.href, { title, topic, date: field('date'), url: url.href })
  }
  return [...items.values()]
}

export async function aiReadings() {
  const response = await fetch(source, { signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw Error('Reading list unavailable')
  const items = parseReadings(await response.text())
  if (!items.length) throw Error('Empty reading list')
  return Response.json({ items })
}
