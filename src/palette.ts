import type { Source } from '../worker/types.ts'
import { projectsFor } from './companions.ts'

export type Entry = {
  id: string
  kind: 'page' | 'topic' | 'source' | 'action'
  label: string
  hint?: string
  path?: string
  slug?: string
  /** Set when the entry has its own feed, so stories can be searched inside it. */
  feed?: string
  /** Lower-ranked words, such as the ecosystem or repository. */
  meta?: string
}
export type Scope = 'all' | 'stories' | 'source' | 'topic' | 'action'
export const prefixes: Record<string, Scope> = { '@': 'source', '#': 'topic', '>': 'action' }

const technologies =
  'Java,JavaScript,TypeScript,Python,Rust,Go,Kotlin,React,Node.js,PostgreSQL,Kubernetes,Docker,Spring Boot,Linux,Redis,Ruby,PHP,Deno,SQLite'.split(
    ',',
  )
// What people type, keyed by the compact form of the name it stands for.
const aliases: Record<string, string> = {
  javascript: 'js ecmascript',
  typescript: 'ts',
  python: 'py',
  go: 'golang',
  rust: 'rs',
  ruby: 'rb',
  kotlin: 'kt',
  react: 'reactjs',
  nodejs: 'node',
  postgresql: 'postgres pg psql',
  kubernetes: 'k8s kube',
  docker: 'containers',
  springboot: 'spring',
  openjdk: 'jdk java',
  java: 'jvm jdk',
  hackernews: 'hn ycombinator',
  rubyonrails: 'ror rails',
  netruntime: 'dotnet csharp c#',
  aspnetcore: 'dotnet',
  mongodb: 'mongo',
  elasticsearch: 'elastic',
  terraform: 'tf',
  opentelemetryjava: 'otel',
  aws: 'amazon',
  googlecloudgcp: 'gcloud',
  security: 'cve vulnerabilities advisories',
  securityadvisories: 'cve vulnerabilities',
  devops: 'infra ci',
}
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
export const compact = (s: string) => fold(s).replace(/[^\p{L}\p{N}+#]/gu, '')
const split = (s: string) =>
  fold(s)
    .split(/[^\p{L}\p{N}+#]+/u)
    .filter(Boolean)
const aliasesOf = (label: string) => {
  const key = compact(label)
  return Object.hasOwn(aliases, key) ? aliases[key].split(' ') : []
}

export function catalogueEntries(sources: Source[]): Entry[] {
  const projects = projectsFor(sources)
  const listed = new Set(projects.map((p) => p.slug))
  const feeds = new Set(sources.filter((s) => s.status !== 'invalid').map((s) => s.slug))
  const names = [
    ...technologies,
    ...[...new Set(sources.flatMap((s) => [s.category, s.ecosystem]))]
      .filter((k) => k && !technologies.includes(k))
      .sort(),
  ]
  return [
    ...names.map((label): Entry => ({
      id: 'topic:' + label,
      kind: 'topic',
      label,
      path: '/topic/' + encodeURIComponent(label),
      slug: label,
    })),
    ...[...projects, ...sources.filter((s) => !listed.has(s.slug))].map((s): Entry => ({
      id: 'source:' + s.slug,
      kind: 'source',
      label: s.name,
      hint: [...new Set([s.category, s.ecosystem])].join(' · '),
      path: (s.category === 'Community' && s.slug !== 'dev-community' ? '/community/' : '/project/') + s.slug,
      slug: s.slug,
      feed: feeds.has(s.slug) ? s.slug : undefined,
      meta: s.category + ' ' + s.ecosystem + ' ' + s.repo,
    })),
  ]
}

/** Edits between two words, counting a swap of neighbours as one. Stops caring above `max`. */
function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let before: number[] = [],
    last = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + Number(a[i - 1] !== b[j - 1]))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        row[j] = Math.min(row[j], before[j - 2] + 1)
    }
    before = last
    last = row
  }
  return last[b.length]
}
/** 100 is an exact name and 0 is no match. Every word of the query has to match something. */
export function score(query: string, entry: Entry) {
  const whole = compact(query)
  if (!whole) return 0
  const name = compact(entry.label)
  const other = aliasesOf(entry.label)
  if (name === whole) return 100
  if (other.includes(whole)) return 95
  if (name.startsWith(whole)) return 90 - Math.min(10, (name.length - whole.length) / 2)
  const words = split(entry.label),
    meta = split(entry.meta || '')
  const initials = words.map((w) => w[0]).join('')
  let total = 0
  const tokens = split(query)
  for (const token of tokens) {
    const slack = token.length >= 7 ? 2 : token.length >= 4 ? 1 : 0
    const close = (w: string) =>
      w.length >= 4 &&
      (distance(token, w, slack) <= slack || distance(token, w.slice(0, token.length), slack) <= slack)
    const best = words.includes(token)
      ? 76
      : words.some((w) => w.startsWith(token))
        ? 70
        : other.some((w) => w.startsWith(token))
          ? 62
          : token.length > 1 && initials === token
            ? 60
            : token.length > 2 && name.includes(token)
              ? 50
              : token.length > 1 && meta.some((w) => w.startsWith(token))
                ? 40
                : slack && [...words, name].some(close)
                  ? 25
                  : 0
    if (!best) return 0
    total += best
  }
  return total / tokens.length
}
export function rank(query: string, entries: Entry[]) {
  const found = entries
    .map((entry) => ({ entry, score: score(query, entry) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.label.length - b.entry.label.length)
  // Guesses at a typo only help when nothing matches as typed.
  return found[0]?.score >= 50 ? found.filter((r) => r.score > 30) : found
}
/** Search articles for the name they use: "k8s" becomes "Kubernetes". */
export function canonical(query: string) {
  const key = compact(query)
  return technologies.find((t) => aliasesOf(t).includes(key)) || query.trim()
}
/** Split a label so that the matching parts can be emphasised. */
export function highlight(label: string, query: string): [text: string, hit: boolean][] {
  const lower = label.toLowerCase()
  const hits = new Array<boolean>(label.length).fill(false)
  if (lower.length === label.length)
    for (const token of query.toLowerCase().split(/\s+/).filter(Boolean)) {
      let at = lower.indexOf(token)
      while (at > 0 && /[\p{L}\p{N}]/u.test(lower[at - 1])) {
        const next = lower.indexOf(token, at + 1)
        if (next < 0) break
        at = next
      }
      if (at >= 0) hits.fill(true, at, at + token.length)
    }
  const parts: [string, boolean][] = []
  for (let i = 0; i < label.length; i++) {
    const last = parts.at(-1)
    if (last && last[1] === hits[i]) last[0] += label[i]
    else parts.push([label[i], hits[i]])
  }
  return parts
}
