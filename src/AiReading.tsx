import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { Reading } from '../worker/ai'
import { aiSources } from '../data/aiSources'
import issue from '../data/ai-issue-01.json'
import './ai.css'

const [cover] = issue
const pageSize = 30

function publisher(story: Reading) {
  const original = story.url.replace(/^https:\/\/web\.archive\.org\/web\/\d+\//, '')
  return new URL(original).hostname.replace(/^www\./, '')
}

function Credit({ story }: { story: Reading }) {
  return (
    <small>
      {publisher(story)}
      {story.date && ' · ' + story.date}
    </small>
  )
}

function useLiveReadings() {
  const [feeds, setFeeds] = useState<Record<string, Reading[]>>({})
  useEffect(() => {
    const controller = new AbortController()
    const pending = aiSources.values()
    async function load() {
      for (const source of pending) {
        if (controller.signal.aborted) return
        try {
          const response = await fetch('/api/ai?source=' + encodeURIComponent(source.id), {
            signal: controller.signal,
          })
          if (!response.ok) continue
          const { items } = (await response.json()) as { items: Reading[] }
          if (!controller.signal.aborted) setFeeds((prev) => ({ ...prev, [source.id]: items }))
        } catch {
          // A failed source leaves the published issue and the other blogs available.
        }
      }
    }
    for (let i = 0; i < Math.min(4, aiSources.length); i++) void load()
    return () => controller.abort()
  }, [])
  return useMemo(() => {
    const seen = new Set(issue.map((story) => story.url))
    return aiSources
      .flatMap(({ id }) => feeds[id] ?? [])
      .filter((item) => {
        if (seen.has(item.url)) return false
        seen.add(item.url)
        return true
      })
  }, [feeds])
}

export default function AiReading() {
  const [topic, setTopic] = useState('')
  const [blog, setBlog] = useState('')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const extra = useLiveReadings()
  const all = [...issue, ...extra]
  const topics = [...new Set(all.map((story) => story.topic))].sort()
  const blogs = [...new Set(all.map(publisher))].sort()
  const term = search.trim().toLowerCase()
  const showCover = !topic && !blog && !term
  function matches(story: Reading & { summary?: string }) {
    if (topic && story.topic !== topic) return false
    if (blog && publisher(story) !== blog) return false
    return (
      !term ||
      [story.title, story.summary, story.topic, publisher(story)].join(' ').toLowerCase().includes(term)
    )
  }
  const selection = issue.filter((story) => !(showCover && story === cover) && matches(story))
  const links = extra.filter(matches)
  const count = selection.length + links.length
  return (
    <main className="ai-reading">
      <div className="ai-mast">
        <h1>AI Journal</h1>
        <a href="https://antaripasaha.com/blogs" target="_blank" rel="noreferrer">
          Issue 01 selections by Antaripa Saha <ArrowUpRight size={15} />
        </a>
        <span>Issue 01 · December 2026</span>
      </div>
      <div className="ai-filters" role="search" aria-label="AI Journal" onChange={() => setLimit(pageSize)}>
        <input
          type="search"
          aria-label="Search AI Journal"
          placeholder="Search articles and summaries"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select aria-label="Topic" value={topic} onChange={(event) => setTopic(event.target.value)}>
          <option value="">All topics</option>
          {topics.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select aria-label="Blog" value={blog} onChange={(event) => setBlog(event.target.value)}>
          <option value="">All blogs</option>
          {blogs.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        {!showCover && (
          <button
            onClick={() => {
              setTopic('')
              setBlog('')
              setSearch('')
              setLimit(pageSize)
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      {!showCover && (
        <p role="status">
          {count === 0
            ? 'No matches. Try another topic or blog.'
            : count + (count === 1 ? ' article' : ' articles')}
        </p>
      )}
      {showCover && (
        <a className="ai-cover" href={cover.url} target="_blank" rel="noreferrer">
          <img
            src="/ai-cover.webp"
            width="1536"
            height="1024"
            alt="A researcher peers through a telescope into an engraved head filled with orbits."
          />
          <div>
            <span className="ai-kicker">Cover story / {cover.topic}</span>
            <h2>{cover.title}</h2>
            <p>{cover.summary}</p>
            <Credit story={cover} />
            <strong>
              Read the story <ArrowUpRight size={18} />
            </strong>
          </div>
        </a>
      )}
      {selection.length > 0 && (
        <section className="ai-stories" aria-label="In this issue">
          {selection.slice(0, limit).map((story) => (
            <article key={story.url}>
              <span className="ai-kicker">{story.topic}</span>
              <h2>
                <a href={story.url} target="_blank" rel="noreferrer">
                  {story.title} <ArrowUpRight size={18} />
                </a>
              </h2>
              <p>{story.summary}</p>
              <Credit story={story} />
              {story.archive && (
                <a className="ai-archive" href={story.archive} target="_blank" rel="noreferrer">
                  Archived copy <ArrowUpRight size={14} />
                </a>
              )}
            </article>
          ))}
        </section>
      )}
      {links.length > 0 && limit > selection.length && (
        <section className="ai-extra">
          <h2>Beyond this issue</h2>
          {links.slice(0, limit - selection.length).map((story) => (
            <a key={story.url} href={story.url} target="_blank" rel="noreferrer">
              <span>{story.title} <ArrowUpRight size={16} /></span>
              <small>{story.topic} · {publisher(story)}</small>
            </a>
          ))}
        </section>
      )}
      {count > limit && (
        <button className="ai-more" onClick={() => setLimit(limit + pageSize)}>
          Load more articles
        </button>
      )}
    </main>
  )
}
