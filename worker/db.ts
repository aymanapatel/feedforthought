import type { Article, Source } from './types.ts'
import { download, normalize } from './feeds.ts'

const columns =
  'id,sourceSlug,sourceName,domain,url,title,summary,author,primaryTopic,topics,releaseProject,releaseVersion,release,clusterId,importanceScore,publishedAt,category,security,severity,discussionUrl,points,commentCount'.split(
    ',',
  )
export async function poll(db: D1Database, now = Date.now()) {
  const due = await db
    .prepare('SELECT * FROM sources WHERE nextPoll<=? ORDER BY nextPoll LIMIT 6')
    .bind(now)
    .all<Source>()
  const statements: D1PreparedStatement[] = []
  const batch = due.results.filter((s, i) => i === 0 || (s.type !== 'kev' && due.results[0].type !== 'kev'))
  if (!batch.length) return
  // Claim the feeds first. If this run is cut short, the next one moves on instead of repeating it.
  await db
    .prepare('UPDATE sources SET nextPoll=? WHERE slug IN (' + batch.map(() => '?') + ')')
    .bind(now + 15 * 60000, ...batch.map((s) => s.slug))
    .run()
  const byUrl = new Map<string, string>()
  await Promise.all(
    batch.map(async (s) => {
      try {
        const { entries, etag, modified } = await download(s, now)
        const articles = entries.map((e) => normalize(s, e, now)).filter((a): a is Article => a !== null)
        if (articles.length) {
          const known = await db
            .prepare(
              'SELECT id,clusterId,url FROM articles WHERE id IN (' +
                articles.map(() => '?').join(',') +
                ') OR url IN (' +
                articles.map(() => '?').join(',') +
                ')',
            )
            .bind(...articles.map((a) => a.id), ...articles.map((a) => a.url))
            .all<Article>()
          const fresh: object[] = []
          for (const a of articles) {
            if (known.results.some((k) => k.id === a.id)) {
              if (a.discussionUrl) {
                statements.push(
                  db
                    .prepare(
                      `UPDATE articles SET discussionUrl=?1, points=?2, commentCount=?3, author=?4, summary=?5
                     WHERE id=?6 AND (discussionUrl IS NOT ?1 OR points IS NOT ?2 OR commentCount IS NOT ?3
                       OR author IS NOT ?4 OR summary IS NOT ?5)`,
                    )
                    .bind(a.discussionUrl, a.points, a.commentCount, a.author, a.summary, a.id),
                )
              }
              continue
            }
            const { relatedCount, ...row } = a
            row.clusterId =
              known.results.find((k) => k.url === a.url)?.clusterId || byUrl.get(a.url) || a.clusterId
            byUrl.set(a.url, row.clusterId)
            fresh.push({ ...row, topics: JSON.stringify(row.topics) })
          }
          // One statement per feed. D1 limits how many a single run may execute.
          if (fresh.length)
            statements.push(
              db
                .prepare(
                  'INSERT OR IGNORE INTO articles (' +
                    columns +
                    ') SELECT ' +
                    columns.map((k) => "value->>'$." + k + "'") +
                    ' FROM json_each(?)',
                )
                .bind(JSON.stringify(fresh)),
            )
        }
        const time = new Date(now).toISOString()
        const minutes = s.type === 'github' ? 105 : s.type === 'kev' ? 180 : 15
        statements.push(
          db
            .prepare(
              "UPDATE sources SET status='healthy',checkedAt=?,lastSuccess=?,failures=0,error=NULL,nextPoll=?,etag=?,modified=? WHERE slug=?",
            )
            .bind(time, time, now + minutes * 60000, etag, modified, s.slug),
        )
      } catch (e) {
        const message = e instanceof Error ? e.message.slice(0, 180) : 'Feed error'
        const dead = /HTTP (404|410)$/.test(message)
        const delay = dead ? 1440 : Math.min(720, 15 * 2 ** Math.min(s.failures, 6))
        statements.push(
          db
            .prepare(
              'UPDATE sources SET status=?,checkedAt=?,error=?,failures=failures+1,nextPoll=? WHERE slug=?',
            )
            .bind(dead ? 'dead' : 'error', new Date(now).toISOString(), message, now + delay * 60000, s.slug),
        )
      }
    }),
  )
  statements.push(
    db
      .prepare(
        'DELETE FROM articles WHERE id IN (SELECT id FROM articles WHERE publishedAt < ? ORDER BY publishedAt LIMIT 100)',
      )
      .bind(new Date(now - 90 * 86400000).toISOString()),
  )
  await db.batch(statements)
}

export const listSources = (db: D1Database) =>
  db
    .prepare(
      'SELECT slug,name,category,ecosystem,type,url,repo,status,checkedAt,lastSuccess,error,failures FROM sources ORDER BY name COLLATE NOCASE',
    )
    .all<Source>()
    .then((r) => r.results)
export async function query(db: D1Database, params: URLSearchParams) {
  const get = (k: string) => params.get(k)?.slice(0, 120) || ''
  const view = get('view'),
    limit = Math.min(50, Math.max(1, parseInt(get('limit')) || 20))
  const offset = Math.min(5000, Math.max(0, parseInt(get('offset')) || 0))
  const args: (string | number)[] = []
  const where = ['publishedAt >= ?']
  const now = Date.now()
  args.push(new Date(now - (view === 'brief' ? 1 : 90) * 86400000).toISOString())
  if (view === 'releases') where.push('release=1')
  if (view === 'security') where.push('security=1')
  if (view === 'news') where.push("release=0 AND security=0 AND category<>'Community'")
  if (view === 'radar')
    where.push("release=1 AND releaseVersion GLOB '*[0-9].[0-9]*' AND releaseVersion NOT GLOB '*[^v.0-9]*'")
  if (view === 'community') where.push("category='Community'")
  if (view === 'community-highlights')
    where.push(`id IN (
      (SELECT id FROM articles WHERE sourceSlug='hacker-news' ORDER BY publishedAt DESC LIMIT 1),
      (SELECT id FROM articles WHERE sourceSlug='lobsters' ORDER BY publishedAt DESC LIMIT 1)
    )`)
  if (view === 'jdk') where.push("(primaryTopic='Java' OR title LIKE '%JEP %')")
  for (const key of ['category', 'sourceSlug', 'clusterId', 'primaryTopic']) {
    if (get(key)) {
      where.push(key + '=?')
      args.push(get(key))
    }
  }
  if (get('topic')) {
    where.push('EXISTS(SELECT 1 FROM json_each(topics) WHERE value=? COLLATE NOCASE)')
    args.push(get('topic'))
  }
  if (get('q')) {
    where.push(
      "instr(lower(title||' '||sourceName||' '||topics||' '||summary||' '||coalesce(aiSummary,'')),lower(?))>0",
    )
    args.push(get('q'))
  }
  const ranked = view === 'brief' || get('sort') === 'top'
  const count = '(SELECT COUNT(*)-1 FROM articles b WHERE b.clusterId=a.clusterId)'
  const sql =
    'WITH pool AS (SELECT a.*,' +
    count +
    ' AS relatedCount FROM articles a WHERE ' +
    where.join(' AND ') +
    ' ORDER BY publishedAt DESC LIMIT ? OFFSET ?) SELECT * FROM pool ' +
    (ranked
      ? 'ORDER BY importanceScore + min(relatedCount,5)*10 - (unixepoch()-unixepoch(publishedAt))/7200.0 DESC, publishedAt DESC LIMIT ? OFFSET ?'
      : 'ORDER BY publishedAt DESC')
  args.push(ranked ? 600 : limit + 1, ranked ? 0 : offset)
  if (ranked) args.push(limit + 1, offset)
  const { results } = await db
    .prepare(sql)
    .bind(...args)
    .all<Omit<Article, 'topics'> & { topics: string; aiSummary: string | null; summaryRetryAt: number }>()
  const articles = results.slice(0, limit).map(({ aiSummary, summaryRetryAt, ...a }): Article => ({
    ...a,
    summary: aiSummary || a.summary,
    summarySource: aiSummary ? 'openrouter' : 'publisher',
    topics: JSON.parse(a.topics) as string[],
    release: !!a.release,
    security: !!a.security,
    importanceScore: a.importanceScore + Math.min(a.relatedCount, 5) * 10,
  }))
  return { articles, hasMore: results.length > limit }
}
