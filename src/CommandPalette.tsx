import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  CornerDownLeft,
  Hash,
  Layers,
  Link as LinkIcon,
  ListFilter,
  Moon,
  Network,
  Rss,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import type { Article, Source } from '../worker/types'
import { markFor } from './brands'
import { ago, editions, Logo, nav, navigate, type Appearance } from './ui'
import {
  canonical,
  catalogueEntries,
  highlight,
  prefixes,
  rank,
  score,
  type Entry,
  type Scope,
} from './palette'
import './palette.css'

type Row = {
  id: string
  label: string
  hint?: string
  icon: ReactNode
  checked?: boolean
  severity?: string | null
  inside?: Entry
  run: (newTab: boolean) => void
}
type Group = { title: string; rows: Row[]; score: number }
const scopes: [Scope, string][] = [
  ['all', 'All'],
  ['stories', 'Stories'],
  ['source', 'Sources'],
  ['topic', 'Technologies'],
  ['action', 'Actions'],
]
const pages: (Entry & { icon: ReactNode })[] = [
  ...nav.map(([key, label, Icon]) => ({
    id: 'page:' + key,
    kind: 'page' as const,
    label,
    path: key === 'latest' ? '/' : '/' + key,
    meta: {
      security: 'cve advisories',
      today: 'brief summary',
      'interview-preparation': 'practice questions companies coding system design',
      sources: 'health feeds',
    }[key as string],
    icon: <Icon size={18} />,
  })),
  {
    id: 'page:saved',
    kind: 'page',
    label: 'Saved articles',
    path: '/saved',
    meta: 'bookmarks',
    icon: <Bookmark size={18} />,
  },
  {
    id: 'page:community',
    kind: 'page',
    label: 'Community',
    path: '/community',
    meta: 'discussion',
    icon: <Layers size={18} />,
  },
  {
    id: 'page:mcp-info',
    kind: 'page',
    label: 'MCP setup',
    path: '/mcp-info',
    meta: 'ai agent server',
    icon: <Network size={18} />,
  },
]
const mac = /Mac|iP(hone|ad)/.test(navigator.platform)

function readRecents(): string[] {
  try {
    const list = JSON.parse(localStorage.recents || '[]')
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(0, 6) : []
  } catch {
    return []
  }
}
const cache = new Map<string, { at: number; items: Article[] }>()

/** Stories from the API. Waits for a pause in typing, because each uncached search scans the archive. */
function useStories(query: string, feed: string | undefined, limit: number, enabled: boolean) {
  const [state, set] = useState<{ key: string; items: Article[]; error?: boolean }>({ key: '', items: [] })
  const misses = useRef<string[]>([])
  const q = canonical(query)
  const long = q.length >= 3 || /[^\x00-\x7f]{2}/.test(q)
  const key =
    enabled && (long || (feed && !q))
      ? new URLSearchParams({ view: 'search', q, sourceSlug: feed || '', limit: String(limit) }).toString()
      : ''
  useEffect(() => {
    if (!key) return
    const miss = (feed || '') + '|' + q.toLowerCase()
    const saved = cache.get(key)
    if (saved && Date.now() - saved.at < 60000) return set({ key, items: saved.items })
    // A longer query cannot match when a shorter one already found nothing.
    if (!q.includes('"') && misses.current.some((m) => miss.startsWith(m))) return set({ key, items: [] })
    const controller = new AbortController()
    const timer = setTimeout(
      async () => {
        try {
          const r = await fetch('/api/articles?' + key, { signal: controller.signal })
          if (!r.ok) throw Error('HTTP ' + r.status)
          const { articles } = (await r.json()) as { articles: Article[] }
          cache.set(key, { at: Date.now(), items: articles })
          if (!articles.length && q && !q.includes('"')) misses.current.push(miss)
          set({ key, items: articles })
        } catch {
          if (!controller.signal.aborted) set({ key, items: [], error: true })
        }
      },
      q ? 300 : 0,
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [key])
  const ready = state.key === key
  return {
    items: key ? state.items : [],
    busy: !!key && !ready,
    error: ready && !!state.error,
    active: !!key,
  }
}

export function CommandPalette({
  close,
  sources,
  saved,
  openStory,
  appearance,
}: {
  close: () => void
  sources: Source[]
  saved: Article[]
  openStory: (a: Article) => void
  appearance: Appearance
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLInputElement>(null),
    list = useRef<HTMLDivElement>(null)
  const [text, setText] = useState(''),
    [scope, setScope] = useState<Scope>('all'),
    [within, setWithin] = useState<Entry | null>(null),
    [picked, setPicked] = useState(''),
    [recents, setRecents] = useState(readRecents),
    [note, setNote] = useState('')
  const query = text.trim()
  const catalogue = useMemo(() => catalogueEntries(sources), [sources])
  const wantsStories = !!within || scope === 'all' || scope === 'stories'
  const stories = useStories(query, within?.feed, within || scope === 'stories' ? 20 : 8, wantsStories)

  // A layout effect keeps focus inside the tap, which iOS needs before it shows the keyboard.
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    input.current?.focus()
    // Phones overlay the keyboard on the page, so size the sheet to what is still visible.
    const view = window.visualViewport
    const fit = () => {
      if (!view) return
      d.style.setProperty('--sheet', view.height + 'px')
      d.style.setProperty('--sheet-top', view.offsetTop + 'px')
    }
    fit()
    view?.addEventListener('resize', fit)
    view?.addEventListener('scroll', fit)
    return () => {
      view?.removeEventListener('resize', fit)
      view?.removeEventListener('scroll', fit)
      d.close()
    }
  }, [])
  useEffect(() => {
    list.current?.scrollTo(0, 0)
    setPicked('')
  }, [text, scope, within])

  function remember(id: string) {
    const next = [id, ...recents.filter((r) => r !== id)].slice(0, 6)
    localStorage.recents = JSON.stringify(next)
  }
  function visit(path: string, id: string, newTab: boolean) {
    remember(id)
    if (newTab) window.open(path, '_blank', 'noopener')
    else navigate(path)
    close()
  }
  function enter(entry: Entry) {
    remember(entry.id)
    setWithin(entry)
    setText('')
    input.current?.focus()
  }
  function change(value: string) {
    setNote('')
    if (!text && !within && prefixes[value[0]]) {
      setScope(prefixes[value[0]])
      setText(value.slice(1))
    } else setText(value)
  }
  async function copy(value: string, done: string) {
    try {
      await navigator.clipboard.writeText(value)
      setNote(done)
    } catch {
      setNote('Couldn’t copy. Your browser blocked the clipboard.')
    }
  }

  const searchRow = (q: string): Row => ({
    id: 'search:' + q,
    label: 'Search all stories for “' + q + '”',
    icon: <Search size={18} />,
    run: (tab) => visit('/search?q=' + encodeURIComponent(canonical(q)), 'search:' + q, tab),
  })
  const entryRow = (e: Entry): Row => ({
    id: e.id,
    label: e.label,
    hint: e.hint,
    icon:
      e.kind === 'page' ? (
        pages.find((p) => p.id === e.id)?.icon
      ) : e.kind === 'topic' && !markFor(e.label) ? (
        <Hash size={18} />
      ) : (
        <Logo slug={e.slug!} lazy />
      ),
    inside: e.feed ? e : undefined,
    run: (tab) => visit(e.path!, e.id, tab),
  })
  const storyRow = (a: Article, from = 'story:'): Row => ({
    id: from + a.id,
    label: a.title,
    hint: a.sourceName + ' · ' + ago(a.publishedAt),
    icon: <Logo slug={a.sourceSlug} lazy />,
    severity: a.severity,
    run: (tab) => {
      if (tab) window.open(a.url, '_blank', 'noopener')
      close()
      if (!tab) openStory(a)
    },
  })
  const actions: (Row & { meta: string })[] = [
    {
      id: 'action:dark',
      label: appearance.dark ? 'Switch to light mode' : 'Switch to dark mode',
      meta: 'theme appearance dark light night',
      icon: appearance.dark ? <Sun size={18} /> : <Moon size={18} />,
      run: () => appearance.setDark(!appearance.dark),
    },
    ...editions.map(([name, Icon]) => ({
      id: 'action:' + name,
      label: 'Reading style: ' + name,
      meta: 'theme appearance edition',
      icon: <Icon size={18} />,
      checked: appearance.edition === name,
      run: () => appearance.setEdition(name),
    })),
    {
      id: 'action:link',
      label: 'Copy link to this page',
      meta: 'share url',
      icon: <LinkIcon size={18} />,
      run: () => void copy(location.href, 'Link copied'),
    },
    {
      id: 'action:rss',
      label: 'Copy RSS feed address',
      meta: 'subscribe atom url',
      icon: <Rss size={18} />,
      run: () => void copy(location.origin + '/rss.xml', 'RSS address copied'),
    },
    {
      id: 'action:mcp',
      label: 'Copy MCP server address',
      meta: 'ai agent claude url',
      icon: <Network size={18} />,
      run: () => void copy(location.origin + '/mcp', 'MCP address copied'),
    },
    ...(recents.length
      ? [
          {
            id: 'action:clear',
            label: 'Clear recent items',
            meta: 'history delete',
            icon: <Trash2 size={18} />,
            run: () => {
              localStorage.removeItem('recents')
              setRecents([])
              setNote('Recent items cleared')
            },
          },
        ]
      : []),
  ]

  const groups: Group[] = []
  const add = (title: string, rows: Row[], best = 0) => {
    if (rows.length) groups.push({ title, rows, score: best })
  }
  const of = (kind: Entry['kind']) => catalogue.filter((e) => e.kind === kind)
  if (within)
    add(
      'Stories in ' + within.label,
      stories.items.map((a) => storyRow(a)),
    )
  else if (!query) {
    if (scope === 'all') {
      add(
        'Recent',
        recents
          .flatMap((id) => {
            if (id.startsWith('search:'))
              return { ...searchRow(id.slice(7)), label: id.slice(7), icon: <Clock size={18} /> }
            const entry = [...pages, ...catalogue].find((e) => e.id === id)
            return entry ? { ...entryRow(entry), hint: undefined } : []
          })
          .map((r) => ({ ...r, id: 'recent:' + r.id })),
      )
      add('Go to', pages.map(entryRow))
      add('Technologies', of('topic').slice(0, 8).map(entryRow))
      add('Actions', actions)
    }
    if (scope === 'source' || scope === 'topic')
      add(scope === 'source' ? 'Projects & sources' : 'Technologies', of(scope).map(entryRow))
    if (scope === 'action') add('Actions', actions)
  } else {
    const matches = (title: string, entries: Entry[], cap: number) => {
      const found = rank(query, entries)
      add(
        title,
        found.slice(0, scope === 'all' ? cap : 100).map((r) => entryRow(r.entry)),
        found[0]?.score,
      )
    }
    const all = scope === 'all'
    if (all) matches('Go to', pages, 4)
    if (all || scope === 'topic') matches('Technologies', of('topic'), 4)
    if (all || scope === 'source') matches('Projects & sources', of('source'), 7)
    if (all || scope === 'action') {
      const found = actions
        .map((row) => ({ row, score: score(query, { ...row, kind: 'action' }) }))
        .filter((r) => r.score > (all ? 30 : 0))
        .sort((a, b) => b.score - a.score)
      add(
        'Actions',
        found.map((r) => r.row),
        found[0]?.score,
      )
    }
    groups.sort((a, b) => b.score - a.score)
    if (all) {
      const mine = saved.filter((a) =>
        query
          .toLowerCase()
          .split(/\s+/)
          .every((w) => (a.title + ' ' + a.sourceName).toLowerCase().includes(w)),
      )
      add(
        'Saved',
        mine.slice(0, 3).map((a) => storyRow(a, 'saved:')),
      )
    }
    if (all || scope === 'stories') {
      const rows = [searchRow(query), ...stories.items.map((a) => storyRow(a))]
      // Results arrive late, so they go last and never move what is already on screen.
      const weak = !groups.length || groups[0].score < 50
      if (weak && all) groups.unshift({ title: 'Stories', rows, score: 0 })
      else add('Stories', rows)
    }
  }
  const rows = groups.flatMap((g) => g.rows)
  const active = rows.find((r) => r.id === picked) || rows[0]
  const optionId = (r: Row) => 'cp-' + rows.indexOf(r)

  function move(step: number, wrap = true) {
    if (!rows.length) return
    const next = rows.indexOf(active) + step
    const at = wrap ? (next + rows.length) % rows.length : Math.max(0, Math.min(rows.length - 1, next))
    setPicked(rows[at].id)
    document.getElementById('cp-' + at)?.scrollIntoView({ block: 'nearest' })
  }
  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    const { selectionStart, selectionEnd } = e.currentTarget
    if (e.key === 'ArrowDown') move(1)
    else if (e.key === 'ArrowUp') move(-1)
    else if (e.key === 'PageDown') move(8, false)
    else if (e.key === 'PageUp') move(-8, false)
    else if (e.key === 'Enter') active?.run(e.metaKey || e.ctrlKey)
    else if (e.key === 'ArrowRight' && active?.inside && selectionStart === text.length) enter(active.inside)
    else if (e.key === 'Backspace' && !selectionStart && !selectionEnd && (within || scope !== 'all')) {
      if (within) setWithin(null)
      else setScope('all')
    } else return
    e.preventDefault()
  }

  const empty = !rows.length && !stories.busy
  const status = note
    ? note
    : stories.busy
      ? 'Searching stories…'
      : stories.error
        ? 'Story search is unavailable. Try again shortly.'
        : ''
  return (
    <dialog
      ref={dialog}
      className="palette"
      aria-label="Search and commands"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="cp">
        <div className="cp-input">
          <Search size={20} />
          {within && (
            <button
              className="cp-within"
              onClick={() => setWithin(null)}
              aria-label={'Stop searching in ' + within.label}
            >
              {within.label} <X size={13} />
            </button>
          )}
          <input
            ref={input}
            type="text"
            role="combobox"
            aria-label="Search stories, projects, technologies and actions"
            aria-expanded="true"
            aria-controls="cp-list"
            aria-autocomplete="list"
            aria-activedescendant={active && optionId(active)}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            placeholder={within ? 'Search its stories…' : 'Topic, project, source or CVE…'}
            value={text}
            onChange={(e) => change(e.target.value)}
            onKeyDown={onKeyDown}
          />
          {text && (
            <button
              className="cp-clear"
              aria-label="Clear search"
              onClick={() => {
                setText('')
                input.current?.focus()
              }}
            >
              <X size={18} />
            </button>
          )}
          <button className="cp-close" onClick={close}>
            Close
          </button>
        </div>
        {!within && (
          <div className="cp-scopes" role="group" aria-label="Search in">
            {scopes.map(([key, label]) => (
              <button
                key={key}
                aria-pressed={scope === key}
                onClick={() => {
                  setScope(key)
                  input.current?.focus()
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="cp-list" id="cp-list" role="listbox" aria-label="Results" ref={list}>
          {groups.map((g) => (
            <div key={g.title} role="group" aria-label={g.title}>
              <small aria-hidden="true">{g.title}</small>
              {g.rows.map((r) => (
                <div
                  key={r.id}
                  className={'cp-row' + (r === active ? ' on' : '')}
                  role="presentation"
                  onPointerMove={(e) => {
                    if (e.pointerType === 'mouse' && r !== active) setPicked(r.id)
                  }}
                >
                  <div
                    id={optionId(r)}
                    role="option"
                    aria-selected={r === active}
                    className="cp-option"
                    onClick={(e) => r.run(e.metaKey || e.ctrlKey)}
                  >
                    <span className="cp-icon">{r.icon}</span>
                    <span className="cp-text">
                      <span className="cp-label">
                        {highlight(r.label, r.id.startsWith('search:') ? '' : query).map(([part, hit], i) =>
                          hit ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>,
                        )}
                      </span>
                      {r.hint && <span className="cp-hint">{r.hint}</span>}
                    </span>
                    {r.severity && <span className={'severity ' + r.severity}>{r.severity}</span>}
                    {r.checked && <Check size={17} aria-label="Current" />}
                    {r === active && !r.inside && <CornerDownLeft className="cp-enter" size={15} />}
                  </div>
                  {r.inside && (
                    <button
                      className="cp-inside"
                      tabIndex={-1}
                      aria-label={'Search stories in ' + r.label}
                      title="Search its stories"
                      onClick={() => enter(r.inside!)}
                    >
                      <ListFilter size={17} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ))}
          {empty && (
            <p className="cp-empty">
              {scope === 'stories' && !query && !within
                ? 'Type at least three letters to search every story.'
                : stories.error
                  ? 'Couldn’t load stories.'
                  : within && !query
                    ? 'No stories from ' + within.label + ' in the last 90 days.'
                    : 'Nothing matches “' + query + '”.'}
              {scope !== 'all' && !within && query && (
                <button onClick={() => setScope('all')}>
                  Search everything <ArrowRight size={15} />
                </button>
              )}
            </p>
          )}
        </div>
        <div className={'cp-foot' + (status ? ' busy' : '')}>
          <span role="status">{status}</span>
          <span className="cp-keys" aria-hidden="true">
            <kbd>↑↓</kbd> move <kbd>↵</kbd> open <kbd>{mac ? '⌘' : 'Ctrl'} ↵</kbd> new tab
            {active?.inside ? (
              <>
                <kbd>→</kbd> search inside
              </>
            ) : (
              <>
                <kbd>@ # &gt;</kbd> filter
              </>
            )}
          </span>
        </div>
      </div>
    </dialog>
  )
}
