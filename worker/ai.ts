import { decodeHTML } from 'entities'

import type { AiSource } from '../data/aiSources.ts'
import { clean, download } from './feeds.ts'

export type Reading = { title: string; topic: string; date: string; url: string }

export function parseReadings(html: string, source: string) {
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

export async function aiReadings(source: AiSource) {
  if (source.type === 'reading-list') {
    const response = await fetch(source.url, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw Error('Reading list unavailable')
    const items = parseReadings(await response.text(), source.url)
    if (!items.length) throw Error('Empty reading list')
    return Response.json({ items })
  }

  const { entries } = await download(source)
  const items: Reading[] = []
  for (const entry of entries) {
    const title = clean(entry.title, 220)
    const url = entry.url && URL.parse(entry.url, source.url)
    if (!title || !url || url.protocol !== 'https:' || url.username || url.password) continue
    const time = Date.parse(entry.date)
    const date = Number.isFinite(time) ? new Date(time).toISOString().slice(0, 10) : ''
    items.push({ title, url: url.href, date, topic: source.topic })
  }
  return Response.json({ items })
}
