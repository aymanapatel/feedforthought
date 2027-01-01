export const SITE = 'https://www.feedforthought.tech'
export const technologies =
  'Java,JavaScript,TypeScript,Python,Rust,Go,Kotlin,React,Node.js,PostgreSQL,Kubernetes,Docker,Spring Boot,Linux,Redis,Ruby,PHP,Deno,SQLite'.split(
    ',',
  )
export type Page = {
  /** The one address search engines should use for this page. */
  path: string
  /** The visible h1. */
  heading: string
  title: string
  description: string
  /** False for pages that only make sense to the person looking at them, or that have nothing on them. */
  index: boolean
}
// Every page in the navigation has to be listed here. Anything else is served with a 404 status.
export const sections: Record<
  string,
  Pick<Page, 'heading' | 'description'> & { title?: string; index?: false }
> = {
  latest: {
    heading: 'Latest news',
    title: 'Developer news, releases and security advisories',
    description: 'Developer news, software releases and security advisories from across the ecosystem.',
  },
  today: {
    heading: 'Today',
    title: 'Today’s top developer news',
    description:
      'The most important developer news, releases and security advisories from the past 24 hours, ranked by impact and coverage.',
  },
  'deep-dives': {
    heading: 'Deep dives',
    title: 'Software engineering deep dives',
    description: 'Detailed investigations, benchmarks and technical walkthroughs from engineering blogs.',
  },
  postmortems: {
    heading: 'Postmortems',
    title: 'Outage postmortems and incident reports',
    description: 'Outage reports, root causes and lessons from production, gathered from engineering teams.',
  },
  'under-the-hood': {
    heading: 'Under the hood',
    title: 'How software systems work under the hood',
    description: 'How engineers build and scale systems, and how those systems work internally.',
  },
  evergreen: {
    heading: 'Evergreen',
    title: 'Evergreen software engineering reads',
    description: 'Enduring essays and practical software engineering guides worth returning to.',
  },
  ai: {
    heading: 'AI Journal',
    description:
      'An AI reading list for developers, with summaries of articles chosen by topic and publisher.',
  },
  releases: {
    heading: 'Releases',
    title: 'Latest software releases',
    description: 'New versions of languages, frameworks, databases and developer tools as they ship.',
  },
  security: {
    heading: 'Security',
    title: 'Security advisories and CVEs for developers',
    description: 'New CVEs, exploited vulnerabilities and security advisories that affect developers.',
  },
  projects: {
    heading: 'Projects',
    title: 'Open source projects and their releases',
    description: 'Browse languages, frameworks, databases and tools, and follow the latest releases of each.',
  },
  sources: {
    heading: 'Sources health',
    title: 'News sources',
    description: 'Every feed Feedforthought reads, with its current status and when it was last checked.',
  },
  community: {
    heading: 'Community',
    title: 'Developer community discussions',
    description: 'What developers are discussing on Hacker News, Lobsters and other communities.',
  },
  'mcp-info': {
    heading: 'MCP server',
    title: 'MCP server for developer news',
    description:
      'Connect Claude, ChatGPT, Cursor and other AI tools to developer news with the free MCP server.',
  },
  saved: { heading: 'Saved articles', description: 'Articles saved in this browser.', index: false },
  search: { heading: 'Search', description: 'Search developer news.', index: false },
  cluster: { heading: 'Story coverage', description: 'Coverage of one story across sources.', index: false },
}
export const communityNames: Record<string, string> = { 'hacker-news': 'Hacker News', lobsters: 'Lobsters' }

const brand = (title: string) => title + ' | Feedforthought'
export function sectionPage(key: string): Page {
  const { heading, title = heading, description, index = true } = sections[key]
  return { path: key === 'latest' ? '/' : '/' + key, heading, title: brand(title), description, index }
}
export function topicPage(name: string, index = true): Page {
  return {
    path: '/topic/' + encodeURIComponent(name),
    heading: name + ' news',
    title: brand(name + ' news and releases'),
    description: `The latest ${name} news, releases and security advisories from engineering blogs and official sources.`,
    index,
  }
}
export function communityPage(slug: string): Page {
  const name = communityNames[slug]
  return {
    path: '/community/' + slug,
    heading: name,
    title: brand(name + ' stories for developers'),
    description: `Popular ${name} stories, with their scores and links to the discussions.`,
    index: true,
  }
}
export function projectPage(
  source: { slug: string; name: string; category: string; ecosystem: string; type?: string },
  index = true,
): Page {
  const releases = source.type === 'github'
  const named = /\b(news|blog)$/i.test(source.name)
  const about = [...new Set([source.category, source.ecosystem])].join(', ')
  return {
    path: '/project/' + source.slug,
    heading: source.name + (releases ? ' releases' : ''),
    title: brand(source.name + (releases ? ' releases and version history' : named ? ' stories' : ' news')),
    description: releases
      ? `The latest ${source.name} releases with version numbers, dates and release notes. ${about}.`
      : `The latest stories from ${source.name}, with short summaries and links. ${about}.`,
    index,
  }
}
/** The first API request a page makes. The Worker answers it inside the HTML, so both sides build it here. */
export function feedParams(view: string, id = '', coverage?: string) {
  const params = new URLSearchParams({
    view: view === 'latest' ? 'news' : view === 'topic' ? 'latest' : view,
    sort: '',
    limit: '24',
  })
  if (view === 'project' && coverage) params.set('q', '"' + coverage + '"')
  else if (view === 'project' || (view === 'community' && id)) params.set('sourceSlug', id)
  if (view === 'topic') params.set('topic', id)
  return params
}
export const missingPage: Page = {
  path: '/',
  heading: 'Page not found',
  title: brand('Page not found'),
  description: 'This page does not exist.',
  index: false,
}
