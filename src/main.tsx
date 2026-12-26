import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  ExternalLink,
  Layers,
  ShieldAlert,
  SlidersHorizontal,
  Search,
  Radar,
  Network,
} from 'lucide-react'
import type { Article, Source } from '../worker/types'
import { Engraving, IllustrationLibrary } from './Engraving'
import {
  Header,
  Footer,
  Link,
  Menu,
  SourceLine,
  StoryDialog,
  Logo,
  ago,
  nav,
  communities,
  Discussion,
  useAppearance,
} from './ui'
import { CommandPalette } from './CommandPalette'
import { projectsFor, companionsFor, type Project } from './companions'
import { McpGuide } from './McpGuide'
import {
  communityNames,
  communityPage,
  missingPage,
  projectPage,
  sectionPage,
  sections,
  topicPage,
} from './pages'
import './style.css'

type Result = { articles: Article[]; hasMore: boolean }
async function read<T>(path: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(path, { signal })
  if (!r.ok) throw Error('Unable to load the archive')
  return r.json()
}
// The Worker sends the first page of stories with the HTML. Use it once, and only while it is fresh.
let initial: (Result & { key: string }) | null = null
try {
  initial = JSON.parse(document.getElementById('initial')?.textContent || 'null')
} catch {}
const sent = (params: string) => initial?.key === params + '&offset=0' && performance.now() < 60000
function useArticles(params: string, enabled = true) {
  const [state, set] = useState<{
    key: string
    error?: boolean
    busy: boolean
    more: boolean
    items: Article[]
  }>(() =>
    sent(params)
      ? { key: params, busy: false, more: initial!.hasMore, items: initial!.articles }
      : { key: '', busy: true, more: false, items: [] },
  )
  const [page, setPage] = useState({ key: '', offset: 0, retry: 0 })
  const offset = page.key === params ? page.offset : 0
  useEffect(() => {
    if (!enabled) return
    if (sent(params) && !page.retry) {
      initial = null
      return
    }
    const controller = new AbortController()
    set((s) => ({ key: params, items: offset ? s.items : [], busy: true, more: false }))
    read<Result>('/api/articles?' + params + '&offset=' + offset, controller.signal)
      .then((r) =>
        set((s) => ({
          key: params,
          busy: false,
          items: [...(offset ? s.items : []), ...r.articles],
          more: r.hasMore,
        })),
      )
      .catch(() => {
        if (!controller.signal.aborted) set((s) => ({ ...s, busy: false, error: true }))
      })
    return () => controller.abort()
  }, [params, offset, page.retry, enabled])
  return { ...state, load: () => setPage({ key: params, offset: state.items.length, retry: page.retry + 1 }) }
}
function Directory({ sources, projects }: { sources: Source[]; projects: boolean }) {
  const [q, setQ] = useState(''),
    [filter, setFilter] = useState('')
  const all = projects ? projectsFor(sources) : sources
  const options = projects
    ? [...new Set(all.map((s) => s.category))].sort()
    : ['healthy', 'error', 'dead', 'invalid', 'pending']
  const match = (s: Project) => (projects ? s.category : s.status)
  const rows = all.filter(
    (s) =>
      (s.name + ' ' + s.ecosystem + ' ' + s.repo + ' ' + s.category)
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      (!filter || match(s) === filter),
  )
  return (
    <section className="directory">
      <h1>{projects ? 'Projects' : 'Sources health'}</h1>
      <div className="tools">
        <div className="field">
          <Search size={17} />
          <input
            value={q}
            placeholder={projects ? 'Find a project…' : 'Find a source…'}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select aria-label="Filter directory" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">
            All {projects ? 'categories' : 'statuses'} ({all.length})
          </option>
          {options.map((k) => (
            <option key={k} value={k}>
              {k} ({all.filter((s) => match(s) === k).length})
            </option>
          ))}
        </select>
      </div>
      {!projects && (
        <div className="stats">
          {options.map((k) => (
            <button key={k} className={'status ' + k} onClick={() => setFilter(filter === k ? '' : k)}>
              <i />
              {all.filter((s) => s.status === k).length} {k}
            </button>
          ))}
        </div>
      )}
      <div className={projects ? 'projects' : 'source-list'}>
        {rows.map((s) =>
          projects ? (
            <Link key={s.slug} to={'/project/' + s.slug}>
              <Logo slug={s.slug} />
              <div>
                <strong>{s.name}</strong>
                <small>
                  {s.category} · {s.ecosystem}
                </small>
              </div>
              <ArrowUpRight size={16} />
            </Link>
          ) : (
            <div key={s.slug} className="source">
              <Link to={'/project/' + s.slug}>
                <Logo slug={s.slug} />
                {s.name}
              </Link>
              <span className={'status ' + s.status}>
                <i />
                {s.status}
              </span>
              <small>{s.error || s.category}</small>
              <time>{s.checkedAt ? ago(s.checkedAt) : 'Not checked'}</time>
              {s.status !== 'invalid' && (
                <a href={s.url} target="_blank" rel="noreferrer" title="Open feed">
                  <ExternalLink size={16} />
                </a>
              )}
            </div>
          ),
        )}
      </div>
      {!rows.length && <p>No matching {projects ? 'projects' : 'sources'}.</p>}
    </section>
  )
}
function distinct(list: Article[], key: 'sourceSlug' | 'clusterId') {
  const seen = new Set<string>()
  return list.filter((a) => !seen.has(a[key]) && seen.add(a[key]))
}
function CompanionProjects({ projects }: { projects: Project[] }) {
  return (
    <section className="companions" aria-label="Companion projects">
      <h2>
        <Network />
        Companion projects
      </h2>
      <div className="companion-links">
        {projects.map((p) => (
          <Link key={p.slug} className="companion" to={'/project/' + p.slug}>
            <Logo slug={p.slug} />
            <strong>{p.name}</strong>
            <small>{p.category}</small>
            <ArrowRight size={16} />
          </Link>
        ))}
      </div>
      <Link to="/projects" className="all">
        All projects <ArrowRight />
      </Link>
    </section>
  )
}
function ReleaseRadar() {
  const radar = useArticles('view=radar&limit=24')
  const releases = distinct(radar.items, 'sourceSlug').slice(0, 6)
  return (
    <section>
      <h2>
        <Radar />
        Release radar
      </h2>
      {releases.map((a) => (
        <Link className="release" key={a.id} to={'/project/' + a.sourceSlug}>
          <Logo slug={a.sourceSlug} />
          <strong>{a.sourceName}</strong>
          <code>{a.releaseVersion?.replace(/^v?/, 'v')}</code>
          <time>{ago(a.publishedAt)}</time>
        </Link>
      ))}
      {!releases.length && !radar.busy && <p>No stable releases yet.</p>}
      <Link to="/releases" className="all">
        All releases <ArrowRight />
      </Link>
    </section>
  )
}
function Rail({ open, companions }: { open: (a: Article) => void; companions?: Project[] }) {
  const alerts = useArticles('view=security&limit=12')
  const highlights = useArticles('view=community-highlights&limit=2')
  return (
    <aside>
      {companions ? <CompanionProjects projects={companions} /> : <ReleaseRadar />}
      <section>
        <h2>
          <ShieldAlert />
          Security watch
        </h2>
        {alerts.items
          .filter((a) => a.severity)
          .slice(0, 3)
          .map((a) => (
            <button key={a.id} className="alert" onClick={() => open(a)}>
              <div>
                <span className={'severity ' + a.severity}>{a.severity}</span>
                <code>{a.title.split(':')[0]}</code>
              </div>
              <strong>{a.title.replace(/^[^:]+: /, '')}</strong>
            </button>
          ))}
        <Link to="/security" className="all">
          All advisories <ArrowRight />
        </Link>
      </section>
      <section className="community-rail">
        <h2>
          <Layers />
          Community
        </h2>
        {communities.map(({ slug, name }) => {
          const story = highlights.items.find((a) => a.sourceSlug === slug)
          return (
            <div className="community-preview" key={slug}>
              <Link to={'/community/' + slug} className="all">
                <Logo slug={slug} />
                {name}
                <ArrowRight />
              </Link>
              {story && (
                <>
                  <button onClick={() => open(story)}>{story.title}</button>
                  <div className="community-meta">
                    <time>{ago(story.publishedAt)}</time>
                    <Discussion a={story} />
                  </div>
                </>
              )}
            </div>
          )
        })}
      </section>
    </aside>
  )
}
type Actions = { open: (a: Article) => void; save: (a: Article) => ReactNode }
function Feature({ a, open, save }: Actions & { a: Article }) {
  return (
    <article className="feature">
      <div className="feature-text">
        <div className="eyebrow">
          <b />
          Top story
          <span /> {a.primaryTopic}
        </div>
        <h2>
          <button onClick={() => open(a)}>{a.title}</button>
        </h2>
        <p>{a.summary}</p>
        <div className="info">
          <SourceLine a={a} />
          {save(a)}
        </div>
      </div>
      <button className="art" aria-label="Read top story" onClick={() => open(a)}>
        <Engraving article={a} feature />
      </button>
    </article>
  )
}
function Row({ a, open, save }: Actions & { a: Article }) {
  return (
    <article className="row">
      <button className="story-art" tabIndex={-1} onClick={() => open(a)} aria-label={'Open ' + a.title}>
        <Engraving article={a} />
      </button>
      <div className="row-copy">
        <div className="meta">
          <SourceLine a={a} />
          {a.severity ? (
            <span className={'severity ' + a.severity}>{a.severity}</span>
          ) : (
            <span className="topic">{a.release ? a.category : a.primaryTopic}</span>
          )}
        </div>
        <h2>
          <button onClick={() => open(a)}>{a.title}</button>
        </h2>
        {a.summary && <p>{a.summary}</p>}
        {a.discussionUrl && (
          <div className="community-meta">
            <Discussion a={a} />
            <span>{a.domain}</span>
          </div>
        )}
      </div>
      {save(a)}
    </article>
  )
}
const sectionNotes: Record<string, string> = {
  today: 'The past 24 hours, ranked by impact, coverage and recency.',
  'deep-dives': 'Detailed investigations, benchmarks and technical walkthroughs.',
  postmortems: 'Outage reports, root causes and lessons from production.',
  'under-the-hood': 'How engineers build systems and how those systems work internally.',
  evergreen: 'Enduring essays and practical guides worth returning to.',
}

const classics = [
  ['The Twelve-Factor App', 'Adam Wiggins', 'https://12factor.net/'],
  [
    'Latency Numbers Every Programmer Should Know',
    'Colin Scott',
    'https://colin-scott.github.io/personal_website/research/interactive_latency.html',
  ],
  ['The Architecture of Open Source Applications', 'Amy Brown and Greg Wilson', 'https://aosabook.org/en/'],
]

function Feed({
  view,
  id,
  sources,
  saved,
  open,
  save,
}: { view: string; id: string; sources: Source[]; saved: Article[] } & Actions) {
  const [filter, setFilter] = useState(''),
    [sort, setSort] = useState('')
  const home = view === 'latest',
    releases = view === 'releases',
    local = view === 'saved'
  const projects = view === 'project' ? projectsFor(sources) : []
  const project: Project | undefined =
    projects.find((p) => p.slug === id) || sources.find((s) => s.slug === id)
  const companions =
    view === 'project' ? (project ? companionsFor(project, sources, projects) : []) : undefined
  const search = new URLSearchParams(location.search).get('q') || ''
  const community = view === 'community' ? communities.find((c) => c.slug === id) : undefined
  const query = new URLSearchParams({
    view: home
      ? filter === 'Community'
        ? 'community'
        : filter === 'Security'
          ? 'security'
          : filter === 'Releases'
            ? 'releases'
            : 'news'
      : view,
    sort,
    limit: '24',
  })
  if (view === 'project') {
    if (project?.coverage && !project.url) query.set('q', '"' + project.coverage + '"')
    else query.set('sourceSlug', id)
  }
  if (view === 'cluster') query.set('clusterId', id)
  if (community) query.set('sourceSlug', community.slug)
  if (view === 'search') query.set('q', search)
  if (view === 'topic') {
    query.set('view', 'latest')
    query.set('topic', id)
  }
  if (filter && !home) query.set('category', filter)
  if (home && filter && !['Community', 'Security', 'Releases'].includes(filter)) {
    query.set('view', 'latest')
    query.set('topic', filter)
  }
  const feed = useArticles(query.toString(), !local)
  const items = local ? saved : feed.items
  const title =
    (
      {
        cluster: 'Story coverage',
        topic: topicPage(id || '').heading,
        project: project ? projectPage(project).heading : id,
        search: 'Results for “' + search + '”',
        saved: 'Saved articles',
        community: community?.name || 'Community',
        latest: 'Latest news',
      } as Record<string, string>
    )[view] ||
    nav.find((n) => n[0] === view)?.[1] ||
    'News'
  const filters = home
    ? [
        'Java',
        'Rust',
        'Go',
        'Python',
        'JavaScript',
        'PostgreSQL',
        'Kubernetes',
        'Community',
        'Security',
        'Releases',
      ]
    : [...new Set(sources.filter((s) => s.type === 'github').map((s) => s.category))].sort()
  const leadScore = (a: Article) =>
    a.importanceScore +
    (a.title.length >= 40 && a.title.length < 80 ? 6 : 0) +
    (/: (What|How|Why|A |The )/i.test(a.title) ? 4 : 0) +
    (a.summary.length > 80 ? 5 : 0) -
    (Date.now() - Date.parse(a.publishedAt)) / 3600000
  const lead =
    home && !filter && !sort ? [...items.slice(0, 24)].sort((a, b) => leadScore(b) - leadScore(a))[0] : null
  let rest = items.filter((a) => a.id !== lead?.id)
  if (lead) {
    const top = distinct(
      rest.filter((a) => a.sourceSlug !== lead.sourceSlug && !a.url.includes('/commit/')),
      'sourceSlug',
    ).slice(0, 5)
    rest = [...top, ...rest.filter((a) => !top.includes(a))]
  }
  if (!['cluster', 'saved'].includes(view)) rest = distinct(rest, 'clusterId')
  return (
    <div className={'layout ' + (home ? 'home' : view === 'project' ? 'project-layout' : '')}>
      <main>
        {lead && <Feature a={lead} open={open} save={save} />}
        <div className="section-head">
          <h1>{title}</h1>
          {community && (
            <a href={community.site} className="community-site" target="_blank" rel="noreferrer">
              Visit site <ArrowUpRight size={15} />
            </a>
          )}
          {(home || releases) && (
            <div className="filters">
              <Menu label={<>{filter || (home ? 'All topics' : 'All categories')}</>}>
                <button onClick={() => setFilter('')}>{home ? 'All topics' : 'All categories'}</button>
                {filters.map((k) => (
                  <button key={k} onClick={() => setFilter(k)}>
                    {k}
                    {filter === k && <Check size={14} />}
                  </button>
                ))}
              </Menu>
              <Menu
                label={
                  <>
                    <SlidersHorizontal size={15} />
                    {sort ? 'Top' : 'Newest'}
                  </>
                }
              >
                <button onClick={() => setSort('')}>Newest first</button>
                <button onClick={() => setSort('top')}>Top stories</button>
              </Menu>
            </div>
          )}
        </div>
        {view === 'community' && (
          <div className="community-links">
            <Link to="/community" className={!community ? 'active' : ''}>
              All
            </Link>
            {communities.map(({ slug, name }) => (
              <Link key={slug} to={'/community/' + slug} className={community?.slug === slug ? 'active' : ''}>
                <Logo slug={slug} />
                {name}
              </Link>
            ))}
          </div>
        )}
        {view === 'project' && project && (
          <div className="project-info">
            <Logo slug={id} />
            <span>
              {project.category} · {project.ecosystem}
            </span>
            {project.repo && (
              <a href={'https://github.com/' + project.repo} target="_blank" rel="noreferrer">
                Repository <ArrowUpRight size={14} />
              </a>
            )}
            {project.site && (
              <a href={project.site} target="_blank" rel="noreferrer">
                Website <ArrowUpRight size={14} />
              </a>
            )}
            {project.url && project.status !== 'invalid' && (
              <a href={project.url} target="_blank" rel="noreferrer">
                Feed <ArrowUpRight size={14} />
              </a>
            )}
          </div>
        )}
        {sectionNotes[view] && <p className="intro">{sectionNotes[view]}</p>}
        {view === 'evergreen' && (
          <section className="classics">
            {classics.map(([name, author, url]) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                <strong>{name}</strong>
                <span>{author}</span>
              </a>
            ))}
            {items.length > 0 && <h2>Recent guides</h2>}
          </section>
        )}
        {rest.map((a) => (
          <Row key={a.id} a={a} open={open} save={save} />
        ))}
        {!local && feed.busy && <p className="empty">Loading stories…</p>}
        {!local && feed.error ? (
          <button className="load" onClick={feed.load}>
            Couldn’t load articles. Try again
          </button>
        ) : (
          view !== 'evergreen' &&
          !items.length &&
          (local || !feed.busy) && (
            <div className="empty">
              {local ? 'Bookmark a story to keep it here.' : 'No articles found.'}{' '}
              <Link to="/">Return to Latest</Link>
            </div>
          )
        )}
        {!local && feed.more && (
          <button className="load" onClick={feed.load}>
            Load more <ChevronDown size={16} />
          </button>
        )}
      </main>
      <Rail open={open} companions={companions} />
    </div>
  )
}
function segment(value = '') {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
const AiReading = lazy(() => import('./AiReading'))

function App() {
  const appearance = useAppearance()
  const [path, change] = useState(location.pathname + location.search)
  const [sources, setSources] = useState<Source[]>([])
  const [saved, setSaved] = useState<Article[]>(() => JSON.parse(localStorage.saved || '[]'))
  const [story, open] = useState<Article | null>(null),
    [search, showSearch] = useState(false)
  const [, part, id] = path.split('?')[0].split('/').map(segment)
  const view = part === 'brief' ? 'today' : part || 'latest'
  useEffect(() => {
    const sync = () => {
      change(location.pathname + location.search)
      open(null)
      showSearch(false)
    }
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        open(null)
        showSearch((shown) => !shown)
      } else if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !(e.target as Element).closest?.('input, select, textarea, dialog, [contenteditable]')
      ) {
        e.preventDefault()
        showSearch(true)
      }
    }
    window.addEventListener('popstate', sync)
    window.addEventListener('keydown', key)
    read<{ sources: Source[] }>('/api/sources')
      .then((d) => setSources(d.sources))
      .catch(() => setSources([]))
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    const project =
      view === 'project' &&
      (projectsFor(sources).find((p) => p.slug === id) || sources.find((s) => s.slug === id))
    // The Worker already sent the right title, so leave it alone until the project's name is known.
    if (view === 'project' && !project && !sources.length) return
    const page = project
      ? projectPage(project)
      : view === 'topic' && id
        ? topicPage(id)
        : view === 'community' && Object.hasOwn(communityNames, id)
          ? communityPage(id)
          : Object.hasOwn(sections, view)
            ? sectionPage(view)
            : missingPage
    document.title = page.title
  }, [view, id, sources])
  function save(a: Article) {
    const active = saved.some((b) => a.id === b.id)
    const label = active ? 'Remove from saved' : 'Save article'
    return (
      <button
        className={'save square ' + (active ? 'active' : '')}
        title={label}
        aria-label={label}
        aria-pressed={active}
        onClick={() => {
          const next = active ? saved.filter((b) => a.id !== b.id) : [a, ...saved]
          setSaved(next)
          localStorage.saved = JSON.stringify(next)
        }}
      >
        <Bookmark size={19} fill={active ? 'currentColor' : 'none'} />
      </button>
    )
  }
  return (
    <div className="shell">
      <IllustrationLibrary />
      <Header appearance={appearance} view={view} sources={sources} onSearch={() => showSearch(true)} />
      {view === 'projects' || view === 'sources' ? (
        <Directory key={view} projects={view === 'projects'} sources={sources} />
      ) : view === 'ai' ? (
        <Suspense fallback={<p role="status">Loading AI Journal…</p>}>
          <AiReading />
        </Suspense>
      ) : view === 'mcp-info' ? (
        <McpGuide />
      ) : (
        <Feed key={path} view={view} id={id} sources={sources} saved={saved} open={open} save={save} />
      )}
      <Footer />
      <button className="search-fab" aria-label="Open search and commands" onClick={() => showSearch(true)}>
        <Search size={23} />
      </button>
      {search && (
        <CommandPalette
          close={() => showSearch(false)}
          sources={sources}
          saved={saved}
          openStory={open}
          appearance={appearance}
        />
      )}
      {story && <StoryDialog a={story} close={() => open(null)} save={save(story)} />}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
