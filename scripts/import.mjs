import { catalogue } from './catalog.mjs'
import { q, execute } from './sql.mjs'
const feeds = catalogue(process.argv.slice(2).find((x) => !x.startsWith('--')))
if (!feeds.length) throw Error('No usable sources')
const sync = process.argv.includes('--replace')
  ? 'DELETE FROM sources WHERE slug NOT IN (' + feeds.map((f) => q(f.slug)).join(',') + ');\n'
  : ''
const sql =
  sync +
  feeds
    .map(
      (f) =>
        'INSERT INTO sources (' +
        Object.keys(f) +
        ',nextPoll) VALUES (' +
        Object.values(f).map(q) +
        ',' +
        (f.error ? 9999999999999 : 0) +
        ') ON CONFLICT(slug) DO UPDATE SET name=excluded.name, category=excluded.category, ecosystem=excluded.ecosystem, repo=excluded.repo, type=excluded.type, url=excluded.url, status=excluded.status, error=excluded.error, nextPoll=excluded.nextPoll, etag=NULL, modified=NULL, failures=0,checkedAt=NULL,lastSuccess=NULL WHERE sources.url<>excluded.url OR sources.type<>excluded.type OR sources.category<>excluded.category OR sources.ecosystem<>excluded.ecosystem OR sources.name<>excluded.name OR sources.repo<>excluded.repo;',
    )
    .join('\n')
execute(sql, process.argv.includes('--remote'))
