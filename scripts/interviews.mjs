// Refresh public problem links separately from the build so outages cannot break deployments.
import { parse } from 'csv-parse/sync'
import { readFileSync, writeFileSync } from 'node:fs'

const questions = JSON.parse(readFileSync('data/interviews.json', 'utf8'))
const companies = [...new Set(questions.map((question) => question.company))]
const base = 'https://raw.githubusercontent.com/liquidslr/leetcode-company-wise-problems/main/'
const links = []
for (const company of companies) {
  const folder = company === 'JPMorgan Chase' ? 'J.P. Morgan' : company
  const response = await fetch(base + encodeURIComponent(folder) + '/5.%20All.csv', {
    signal: AbortSignal.timeout(15000),
  })
  if (response.status === 404) continue
  if (!response.ok) throw Error(company + ': HTTP ' + response.status)
  const rows = parse(await response.text(), { columns: true, skip_empty_lines: true, trim: true })
  const seen = new Set()
  for (const { Title, Link, Difficulty } of rows) {
    if (!Title || !/^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/?$/.test(Link)) continue
    if (!['EASY', 'MEDIUM', 'HARD'].includes(Difficulty) || seen.has(Link)) continue
    links.push({ company, title: Title, url: Link, difficulty: Difficulty.toLowerCase() })
    seen.add(Link)
    if (seen.size === 4) break
  }
  if (rows.length && !seen.size) throw Error('Unexpected question format for ' + company)
}
if (!links.length) throw Error('No coding links found')
writeFileSync('data/interview-coding.json', JSON.stringify(links, null, 2) + '\n')
console.log('Saved', links.length, 'company-tagged coding links')
