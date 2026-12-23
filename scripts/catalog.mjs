import fs from 'node:fs'
import { parse } from 'csv-parse/sync'
import { createHash } from 'node:crypto'
export function catalogue(path) {
  const attached = 'JVM Wire expanded sources.csv'
  const file = path || [attached, 'data/' + attached, 'data/sources.csv'].find((p) => fs.existsSync(p))
  const rows = parse(fs.readFileSync(file), { columns: true, bom: true, skip_empty_lines: true, trim: true })
  if (
    !rows.length ||
    !['category', 'name', 'ecosystem', 'feed_type', 'feed_url', 'github_repo'].every((k) => k in rows[0])
  )
    throw Error('Expected category,name,ecosystem,feed_type,feed_url,github_repo')
  const seen = new Set(),
    names = new Set()
  const feeds = []
  for (const r of rows) {
    const { category, name, ecosystem } = r
    const repo = r.github_repo.replace(/^https?:\/\/github.com\//i, '').replace(/\.git$|\/$/g, '')
    let url =
      r.feed_url ||
      (repo
        ? 'https://github.com/' + repo + (/tag/i.test(r.feed_type) ? '/tags.atom' : '/releases.atom')
        : '')
    if (
      /\b(ai|artificial intelligence|machine learning|llms?)\b/i.test(category) &&
      !/spring[- ]?ai|langchain4j|\bmcp\b|modelcontextprotocol/i.test(name + ' ' + repo)
    )
      continue
    if (
      /openai\.com|simonwillison\.net|research\.google|huggingface\.co|googleblog\.com\/ai/i.test(url) ||
      /^(OpenAI|Simon Willison|Google Research|Hugging Face)\b/i.test(name)
    )
      continue
    if (seen.has(url) && url) continue
    seen.add(url)
    const slugBase =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'source'
    const slug = names.has(slugBase)
      ? slugBase +
        '-' +
        createHash('sha256')
          .update(url + name)
          .digest('hex')
          .slice(0, 8)
      : slugBase
    names.add(slug)
    let type = r.feed_type.toLowerCase()
    if (/github\.com\/[^/]+\/[^/]+\/(tags|releases)\.atom/i.test(url) || /github.*(tag|release)/.test(type))
      type = 'github'
    else if (/dev\.to\/api/.test(url)) type = 'dev'
    else if (/hn\.algolia|hacker-news\.firebaseio/.test(url)) type = 'hn'
    else if (/^https:\/\/lobste\.rs\/(hottest|newest)\.json/.test(url)) type = 'lobsters'
    else if (/known_exploited|cisa\.gov/.test(url) && /json|kev/i.test(type + url)) type = 'kev'
    else if (/api\.github\.com\/advisories/.test(url)) type = 'advisories'
    else if (/services\.nvd\.nist/.test(url)) type = 'nvd'
    const invalid = !URL.canParse(url) || !/^https?:\/\//i.test(url)
    feeds.push({
      slug,
      name,
      category,
      ecosystem,
      type,
      url,
      repo,
      status: invalid ? 'invalid' : 'pending',
      error: invalid ? 'Invalid HTTP feed URL' : null,
    })
  }
  console.log(
    file + ': ' + feeds.length + ' sources (' + (rows.length - feeds.length) + ' excluded or duplicate)',
  )
  return feeds
}
