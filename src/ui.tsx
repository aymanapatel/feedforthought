import { markFor } from './brands'
import { Engraving } from './Engraving'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Bookmark,
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  Layers,
  MessageSquare,
  Monitor,
  Moon,
  Newspaper,
  Radio,
  Rss,
  Search,
  Share2,
  ShieldCheck,
  Sun,
  Tags,
  Terminal,
  BookOpen,
  Boxes,
  X,
  ArrowUpRight,
} from 'lucide-react'
import type { Article, Source } from '../worker/types'
export const nav = [
  ['latest', 'Latest', Newspaper],
  ['releases', 'Releases', Tags],
  ['projects', 'Projects', Boxes],
  ['brief', 'Today’s brief', FileText],
  ['security', 'Security', ShieldCheck],
  ['sources', 'Sources', Radio],
] as const
export const editions = [
  ['Newspaper', Newspaper],
  ['Encarta', BookOpen],
  ['Terminal', Terminal],
] as const
export function ago(d: string) {
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(d)) / 60000))
  return m === 0
    ? 'just now'
    : m < 60
      ? m + 'm ago'
      : m < 1440
        ? Math.floor(m / 60) + 'h ago'
        : Math.floor(m / 1440) + 'd ago'
}
export function navigate(path: string) {
  history.pushState({}, '', path)
  window.dispatchEvent(new Event('popstate'))
  window.scrollTo(0, 0)
}
export function Link({
  to,
  children,
  className,
  title,
}: {
  to: string
  children: ReactNode
  className?: string
  title?: string
}) {
  return (
    <a
      href={to}
      title={title}
      className={className}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
          e.preventDefault()
          navigate(to)
        }
      }}
    >
      {children}
    </a>
  )
}
export function Logo({ slug }: { slug: string }) {
  const img = markFor(slug)
  return img ? (
    <img alt="" className="mark" src={'/marks/' + img + '.svg'} />
  ) : (
    <span className="mark fallback">{slug[0].toUpperCase()}</span>
  )
}
export function Menu({
  label,
  children,
  styleName = '',
}: {
  label: ReactNode
  children: ReactNode
  styleName?: string
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    function close(e: Event) {
      if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && ref.current) ref.current.open = false
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', key)
    }
  }, [])
  return (
    <details className={'menu ' + styleName} ref={ref}>
      <summary aria-label={styleName === 'editions' ? 'Reading style' : undefined}>
        {label}
        <ChevronDown size={14} />
      </summary>
      <div
        className="drop"
        onClick={() => {
          if (ref.current) ref.current.open = false
        }}
      >
        {children}
      </div>
    </details>
  )
}
export function Header({
  view,
  sources,
  onSearch,
}: {
  view: string
  sources: Source[]
  onSearch: () => void
}) {
  const [edition, setEdition] = useState(
      () => editions.find(([name]) => name === localStorage.edition)?.[0] ?? 'Newspaper',
    ),
    [dark, setDark] = useState(localStorage.dark === 'true')
  useEffect(() => {
    document.documentElement.dataset.edition = localStorage.edition = edition
    document.documentElement.classList.toggle('dark', dark)
    localStorage.dark = dark
  }, [dark, edition])
  const Icon = editions.find(([k]) => k === edition)?.[1] || Monitor
  return (
    <>
      <header>
        <div className="date">
          <strong>
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </strong>
          <Link to="/sources">
            <i />
            {sources.length
              ? sources.filter((s) => s.status === 'healthy').length + ' sources online'
              : 'Sources health'}
          </Link>
        </div>
        <Link className="mast" to="/">
          Feedforthought<span>.</span>
        </Link>
        <div className="actions">
          <Menu
            styleName="editions"
            label={
              <>
                <Icon size={17} />
                <span>{edition}</span>
              </>
            }
          >
            <small>Reading style</small>
            {editions.map(([name, Glyph]) => (
              <button key={name} onClick={() => setEdition(name)}>
                <Glyph size={16} />
                {name}
                {edition === name && <Check size={15} />}
              </button>
            ))}
          </Menu>
          <b />
          <Link to="/saved" className={'square ' + (view === 'saved' ? 'active' : '')} title="Saved articles">
            <Bookmark size={20} />
          </Link>
          <button
            className="square"
            aria-label={dark ? 'Light mode' : 'Dark mode'}
            title={dark ? 'Light mode' : 'Dark mode'}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
      </header>
      <nav>
        <div className="navlinks">
          {nav.map(([key, name, Glyph]) => (
            <Link
              key={key}
              className={view === key || (view === 'project' && key === 'projects') ? 'selected' : ''}
              to={key === 'latest' ? '/' : '/' + key}
            >
              <Glyph size={17} />
              {name}
            </Link>
          ))}
        </div>
        <Menu label="More" styleName="more-nav">
          {nav.slice(2).map(([key, name, Glyph]) => (
            <Link key={key} className={view === key ? 'selected' : ''} to={'/' + key}>
              <Glyph size={16} />
              {name}
            </Link>
          ))}
        </Menu>
        <button className="search" aria-label="Search" onClick={onSearch}>
          <Search size={17} />
          <span>Search</span>
          <kbd>⌘ K</kbd>
        </button>
      </nav>
    </>
  )
}
export function Modal({ children, close, label }: { children: ReactNode; close: () => void; label: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <section className="modal">
        <button className="square close" aria-label="Close" onClick={close}>
          <X size={20} />
        </button>
        {children}
      </section>
    </dialog>
  )
}
export function SearchDialog({ close }: { close: () => void }) {
  const [value, setValue] = useState('')
  function go(q: string) {
    if (q.trim()) {
      close()
      navigate('/search?q=' + encodeURIComponent(q.trim()))
    }
  }
  return (
    <Modal close={close} label="Search news">
      <h2>Search the archive</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          go(value)
        }}
      >
        <Search size={20} />
        <input
          aria-label="Search the archive"
          autoFocus
          placeholder="Topic, project, source or CVE…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button className="primary" disabled={!value.trim()}>
          Search
        </button>
      </form>
      <div className="suggestions">
        {['Java', 'Rust', 'Kubernetes', 'PostgreSQL', 'TypeScript'].map((t) => (
          <button key={t} onClick={() => go(t)}>
            {t}
          </button>
        ))}
      </div>
    </Modal>
  )
}
export const communities = [
  { slug: 'hacker-news', name: 'Hacker News', site: 'https://news.ycombinator.com/' },
  { slug: 'lobsters', name: 'Lobsters', site: 'https://lobste.rs/' },
]

export function Discussion({ a }: { a: Article }) {
  if (!a.discussionUrl) return null
  return (
    <div className="discussion">
      {a.points != null && (
        <span>
          {a.points} {a.points === 1 ? 'point' : 'points'}
        </span>
      )}
      <a href={a.discussionUrl} target="_blank" rel="noreferrer" title={'Discussion on ' + a.sourceName}>
        <MessageSquare size={13} />
        {a.commentCount == null
          ? 'Discussion'
          : a.commentCount + (a.commentCount === 1 ? ' comment' : ' comments')}
      </a>
    </div>
  )
}
export function SourceLine({ a }: { a: Article }) {
  const community = communities.some((c) => c.slug === a.sourceSlug)
  return (
    <div className="byline">
      <Link to={(community ? '/community/' : '/project/') + a.sourceSlug}>
        <Logo slug={a.sourceSlug} />
        {a.sourceName}
      </Link>
      <span>·</span>
      <time title={new Date(a.publishedAt).toLocaleString()}>{ago(a.publishedAt)}</time>
      {a.relatedCount > 0 && (
        <Link to={'/cluster/' + a.clusterId}>
          <Layers size={13} />+{a.relatedCount} related
        </Link>
      )}
    </div>
  )
}
function Share({ a }: { a: Article }) {
  const [note, setNote] = useState('')
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: a.title, url: a.url })
      else {
        await navigator.clipboard.writeText(a.url)
        setNote('Link copied')
      }
    } catch (e) {
      // Closing the share sheet is not a failure.
      if ((e as Error).name !== 'AbortError') setNote('Couldn’t share')
    }
  }
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(''), 2500)
    return () => clearTimeout(timer)
  }, [note])
  return (
    <>
      <span className="share-note" role="status">
        {note}
      </span>
      <button className="square share" aria-label="Share story" title="Share story" onClick={share}>
        <Share2 size={19} />
      </button>
    </>
  )
}
export function StoryDialog({ a, close, save }: { a: Article; close: () => void; save: ReactNode }) {
  return (
    <Modal close={close} label="Article details">
      <div className="eyebrow">
        {a.category} / {a.primaryTopic}
      </div>
      <h2>{a.title}</h2>
      <SourceLine a={a} />
      <div className="detail-art">
        <Engraving article={a} />
      </div>
      {a.summarySource === 'openrouter' && <div className="summary-credit">AI summary</div>}
      <p>{a.summary || 'Read the full story at ' + a.domain + '.'}</p>
      <Discussion a={a} />
      <div className="author">
        {a.author !== a.sourceName && (
          <>
            {a.discussionUrl ? 'Submitted by' : 'By'} {a.author} ·{' '}
          </>
        )}
        {new Date(a.publishedAt).toLocaleString()}
      </div>
      <div className="modalfoot">
        <a href={a.url} className="primary" target="_blank" rel="noreferrer">
          Read original <ExternalLink size={15} />
        </a>
        <Share a={a} />
        {save}
      </div>
    </Modal>
  )
}
export function Footer() {
  return (
    <footer>
      <strong>
        Feedforthought<span>.</span>
      </strong>
      <Link to="/community">Community</Link>
      <a href="/rss.xml">
        <Rss size={14} /> RSS
      </a>
      <a href="/atom.xml">Atom</a>
      <a href="/api/articles">
        API <ArrowUpRight size={13} />
      </a>
      <Link to="/mcp-info">MCP</Link>
    </footer>
  )
}
