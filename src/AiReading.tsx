import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { Reading } from '../worker/ai'
import './ai.css'

export function AiReading() {
  const [items, setItems] = useState<Reading[]>()
  const [topic, setTopic] = useState('All')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/ai', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error('Reading list unavailable')
        const { items } = (await response.json()) as { items: Reading[] }
        if (!controller.signal.aborted) setItems(items)
      })
      .catch(() => {
        if (!controller.signal.aborted) setItems([])
      })
    return () => controller.abort()
  }, [attempt])

  return (
    <main className="ai-reading">
      <div className="ai-cover">
        <h1>AI reading room</h1>
        <a href="https://antaripasaha.com/blogs" target="_blank" rel="noreferrer">
          Curated by Antaripa Saha <ArrowUpRight size={16} />
        </a>
        <div className="ai-orbits" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <span key={i} style={{ transform: 'rotate(' + i * 9 + 'deg)' }} />
          ))}
        </div>
      </div>
      {!items ? (
        <p role="status">Loading reading list…</p>
      ) : !items.length ? (
        <p role="alert">
          The reading list is unavailable.{' '}
          <button
            onClick={() => {
              setItems(undefined)
              setAttempt(attempt + 1)
            }}
          >
            Try again
          </button>
        </p>
      ) : (
        <>
          <div className="ai-topics" role="group" aria-label="Filter by topic">
            {['All', ...new Set(items.map((item) => item.topic))].map((name) => (
              <button key={name} aria-pressed={name === topic} onClick={() => setTopic(name)}>
                {name}
              </button>
            ))}
          </div>
          <ul>
            {items
              .filter((item) => topic === 'All' || item.topic === topic)
              .map((item) => (
                <li key={item.url}>
                  <a href={item.url} target="_blank" rel="noreferrer">
                    <span className="ai-topic">{item.topic}</span>
                    <div>
                      <h2>{item.title}</h2>
                      <small>{new URL(item.url).hostname.replace(/^www\./, '')}</small>
                    </div>
                    <span className="ai-date">{item.date}</span>
                    <ArrowUpRight size={22} />
                  </a>
                </li>
              ))}
          </ul>
        </>
      )}
    </main>
  )
}
