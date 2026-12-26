import issue from '../data/ai-issue-01.json' with { type: 'json' }
import { missingPage, SITE, sectionPage, sections, type Page } from '../src/pages.ts'
import type { Article, Source } from './types.ts'

const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
// Keeps "</script>" and "<!--" inside a story from ending the script element.
const json = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c')
const safeLink = (url: string) => (/^https?:\/\//i.test(url) ? esc(url) : '#')

export type Content = { key?: string; articles?: Article[]; hasMore?: boolean; sources?: Source[] }

const day = (iso: string) => {
  const date = new Date(iso)
  return Number.isNaN(date.getTime())
    ? ''
    : `<time datetime="${esc(iso)}">${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</time>`
}
const story = (title: string, url: string, summary: string, byline: string) =>
  `<article class="row"><span class="story-art"></span><div class="row-copy"><div class="meta"><div class="byline">${byline}</div></div><h2><a href="${safeLink(url)}">${esc(title)}</a></h2>${summary ? `<p>${esc(summary)}</p>` : ''}</div></article>`

/** What a reader or crawler sees before the app starts. The app then replaces it. */
export function firstView(page: Page | null, content: Content): string {
  const { heading, description, path } = page ?? missingPage
  const links = Object.keys(sections)
    .map(sectionPage)
    .filter((p) => p.index)
    .map(
      (p) => `<a href="${p.path}"${page && p.path === path ? ' class="selected"' : ''}>${esc(p.heading)}</a>`,
    )
    .join('')
  const body =
    path === '/ai'
      ? issue.map((a) => story(a.title, a.url, a.summary, esc(a.topic) + ' · ' + esc(a.date))).join('')
      : content.sources
        ? '<div class="projects">' +
          content.sources
            .map(
              (s) => `<a href="/project/${encodeURIComponent(s.slug)}"><strong>${esc(s.name)}</strong></a>`,
            )
            .join('') +
          '</div>'
        : (content.articles ?? [])
            .map((a) =>
              story(
                a.title,
                a.url,
                a.summary,
                `<a href="/project/${encodeURIComponent(a.sourceSlug)}">${esc(a.sourceName)}</a><span>·</span>${day(a.publishedAt)}`,
              ),
            )
            .join('')
  return `<div class="shell"><header><a class="mast" href="/">Feedforthought<span>.</span></a></header><nav><div class="navlinks">${links}</div></nav><div class="layout"><main><div class="section-head"><h1>${esc(heading)}</h1></div><p class="intro">${esc(description)}</p>${body}</main></div></div>`
}
/** The same response the app would ask the API for, so that it does not have to. */
export const initialData = ({ key, articles, hasMore }: Content) =>
  key && articles
    ? `<script type="application/json" id="initial">${json({ key, articles, hasMore })}</script>`
    : ''

export function structuredData(page: Page): string {
  const url = SITE + page.path
  const site = { '@type': 'WebSite', '@id': SITE + '/#site', name: 'Feedforthought', url: SITE + '/' }
  const parent = page.path.startsWith('/project/')
    ? sectionPage('projects')
    : page.path.startsWith('/community/')
      ? sectionPage('community')
      : null
  const trail = [{ heading: 'Feedforthought', path: '/' }, ...(parent ? [parent] : []), page]
  const graph: object[] = [site]
  if (page.path !== '/')
    graph.push(
      {
        '@type': 'CollectionPage',
        '@id': url,
        url,
        name: page.heading,
        description: page.description,
        isPartOf: { '@id': site['@id'] },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: trail.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: p.heading,
          item: SITE + p.path,
        })),
      },
    )
  return `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': graph })}</script>`
}
