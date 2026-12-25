import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { Reading } from '../worker/ai'
import issue from '../data/ai-issue-01.json'
import './ai.css'

const [cover, ...stories] = issue
const published = new Set(issue.map((story) => story.url))
const topics = ['All', ...new Set(issue.map((story) => story.topic))]

function Credit({ story }: { story: Reading }) {
  const host = new URL(story.url.replace(/^https:\/\/web\.archive\.org\/web\/\d+\//, '')).hostname
  return (
    <small>
      {host.replace(/^www\./, '')} · {story.date}
    </small>
  )
}

export function AiReading() {
  const [topic, setTopic] = useState('All')
  const [extra, setExtra] = useState<Reading[]>([])
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/ai', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return
        const { items } = (await response.json()) as { items: Reading[] }
        if (!controller.signal.aborted) setExtra(items.filter((item) => !published.has(item.url)))
      })
      .catch(() => {
        // The published issue is bundled and remains readable offline.
      })
    return () => controller.abort()
  }, [])

  const selection = topic === 'All' ? stories : issue.filter((item) => item.topic === topic)
  return (
    <main className="ai-reading">
      <div className="ai-mast">
        <h1>AI Journal</h1>
        <a href="https://antaripasaha.com/blogs" target="_blank" rel="noreferrer">
          Selections by Antaripa Saha <ArrowUpRight size={15} />
        </a>
        <span>Issue 01 · December 2026</span>
      </div>
      <div className="ai-topics" role="group" aria-label="Filter this issue by topic">
        {topics.map((name) => (
          <button key={name} aria-pressed={name === topic} onClick={() => setTopic(name)}>
            {name}
          </button>
        ))}
      </div>
      {topic === 'All' && (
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
      <section className="ai-stories" aria-label="In this issue">
        {selection.map((story) => (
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
      {topic === 'All' && extra.length > 0 && (
        <section className="ai-extra">
          <h2>Beyond this issue</h2>
          {extra.map((story) => (
            <a key={story.url} href={story.url} target="_blank" rel="noreferrer">
              {story.title} <ArrowUpRight size={16} />
            </a>
          ))}
        </section>
      )}
    </main>
  )
}
