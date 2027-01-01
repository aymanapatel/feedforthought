import { useState, useRef, useEffect } from 'react'
import { Check, ChevronDown, ExternalLink, Search } from 'lucide-react'
import questions from '../data/interviews.json'
import coding from '../data/interview-coding.json'
import './interviews.css'

const companies = [...new Set(questions.map((question) => question.company))].sort()
const topics = [...new Set(questions.map((question) => question.topic))].sort()
const storageKey = 'interviews-practised'

function readProgress(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey) || '[]')
    if (Array.isArray(ids)) return questions.filter((q) => ids.includes(q.id)).map((q) => q.id)
  } catch {
    // Practice also works in browsers with storage disabled.
  }
  return []
}

export default function InterviewPreparation() {
  const [done, setDone] = useState(readProgress)
  const [company, setCompany] = useState('')
  const [topic, setTopic] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(() => questions.find((q) => !done.includes(q.id))?.id)
  const [sessionOnly, setSessionOnly] = useState(false)
  const words = search.toLowerCase().trim().split(/\s+/)
  const matches = questions.filter((q) => {
    if ((company && company !== q.company) || (topic && topic !== q.topic)) return false
    const text = [q.company, q.topic, q.title, q.prompt, q.followUp, ...q.checklist].join(' ').toLowerCase()
    return words.every((word) => text.includes(word))
  })
  const current = matches.find((q) => q.id === selected) ?? matches[0]
  const position = matches.indexOf(current)
  const practised = current && done.includes(current.id)
  const problems = coding.filter((link) => link.company === current?.company)

  const card = useRef<HTMLElement>(null)
  const queue = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = queue.current
    const active = list?.querySelector<HTMLElement>('[aria-current]')
    if (!list || !active) return
    const row = active.getBoundingClientRect()
    const bounds = list.getBoundingClientRect()
    if (row.top < bounds.top) list.scrollTop += row.top - bounds.top
    else if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom
  }, [current, company, topic, search])

  function choose(id: string) {
    setSelected(id)
    card.current?.focus({ preventScroll: true })
    if (card.current && card.current.getBoundingClientRect().top < 68) {
      card.current.scrollIntoView({ block: 'start' })
    }
  }

  function toggle() {
    const updated = practised ? done.filter((id) => id !== current.id) : [...done, current.id]
    setDone(updated)
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated))
    } catch {
      setSessionOnly(true)
    }
  }

  function clear() {
    setCompany('')
    setTopic('')
    setSearch('')
  }

  return (
    <main className="prep">
      <div className="prep-heading">
        <div>
          <h1>Interview preparation</h1>
          <p>Senior software engineering · {companies.length} companies</p>
        </div>
        <div className="prep-progress">
          <span>
            {done.length} of {questions.length} practised{sessionOnly && ' · This session only'}
          </span>
          <progress aria-label="Questions practised" value={done.length} max={questions.length} />
        </div>
      </div>
      <div className="prep-filters" role="search" aria-label="Filter interview questions">
        <label>
          <Search size={18} />
          <input
            aria-label="Search questions"
            type="search"
            placeholder="Search Java, Kafka, accessibility…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select aria-label="Company" value={company} onChange={(e) => setCompany(e.target.value)}>
          <option value="">All companies</option>
          {companies.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="">All topics</option>
          {topics.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        {(company || topic || search) && <button onClick={clear}>Clear filters</button>}
      </div>
      {!current ? (
        <p className="empty" role="status">
          No matching questions. Try another company or topic.
        </p>
      ) : (
        <div className="prep-grid">
          <div>
            <article className="prep-card" ref={card} tabIndex={-1} aria-labelledby="practice-question">
              <div className="prep-caption">
                <strong>{current.company}</strong>
                <span>{current.topic}</span>
              </div>
              <h2 id="practice-question" aria-live="polite">
                {current.title}
              </h2>
              <p>{current.prompt}</p>
              <a href={current.source} target="_blank" rel="noreferrer">
                {current.kind} · {new URL(current.source).hostname.replace(/^www\./, '')}{' '}
                <ExternalLink size={14} />
              </a>
              <details key={current.id}>
                <summary>
                  Answer checklist <ChevronDown size={16} />
                </summary>
                <ul>
                  {current.checklist.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <strong>Follow-up</strong>
                <p>{current.followUp}</p>
              </details>
              <div className="prep-actions">
                <button aria-pressed={practised} onClick={toggle}>
                  <Check size={18} />
                  {practised ? 'Practised' : 'Mark practised'}
                </button>
                {matches.length > 1 && (
                  <button
                    className="primary"
                    onClick={() => choose(matches[(position + 1) % matches.length].id)}
                  >
                    {position === matches.length - 1 ? 'First question' : 'Next question'}
                  </button>
                )}
              </div>
            </article>
            {problems.length > 0 && (
              <section className="prep-problems">
                <h2>Code practice · {current.company}</h2>
                {problems.map((problem) => (
                  <a key={problem.url} href={problem.url} target="_blank" rel="noreferrer">
                    {problem.title}{' '}
                    <span>
                      {problem.difficulty} <ExternalLink size={14} />
                    </span>
                  </a>
                ))}
                <a
                  href="https://github.com/liquidslr/leetcode-company-wise-problems"
                  target="_blank"
                  rel="noreferrer"
                >
                  Community-reported LeetCode tags <ExternalLink size={14} />
                </a>
              </section>
            )}
          </div>
          <section className="prep-list">
            <h2>
              Practice queue{' '}
              <span>
                {position + 1} / {matches.length}
              </span>
            </h2>
            <div ref={queue}>
              {matches.map((q) => (
                <button
                  key={q.id}
                  aria-current={q.id === current.id ? 'step' : undefined}
                  onClick={() => choose(q.id)}
                >
                  <span>
                    {q.company} · {q.topic}
                    {done.includes(q.id) && <Check size={16} aria-label="Practised" />}
                  </span>
                  {q.title}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
