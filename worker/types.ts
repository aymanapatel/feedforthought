export interface Source {
  slug: string
  name: string
  category: string
  ecosystem: string
  type: string
  url: string
  repo: string
  status: string
  checkedAt: string | null
  lastSuccess: string | null
  error: string | null
  failures: number
  etag: string | null
  modified: string | null
}
export interface Article {
  id: string
  sourceSlug: string
  sourceName: string
  domain: string
  url: string
  title: string
  promotional?: boolean | null
  summary: string
  summarySource?: 'openrouter' | 'publisher'
  author: string
  discussionUrl?: string | null
  points?: number | null
  commentCount?: number | null
  primaryTopic: string
  topics: string[]
  releaseProject: string | null
  releaseVersion: string | null
  release: boolean
  clusterId: string
  relatedCount: number
  importanceScore: number
  publishedAt: string
  category: string
  security: boolean
  severity: string | null
}
export interface Env {
  DB: D1Database
  OPENROUTER_API_KEY?: string
}
