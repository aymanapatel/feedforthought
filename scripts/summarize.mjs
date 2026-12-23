import { getPlatformProxy } from 'wrangler'
import { summarize } from '../worker/summaries.ts'
import { setTimeout as wait } from 'node:timers/promises'

const { env, dispose } = await getPlatformProxy()
try {
  if (!env.OPENROUTER_API_KEY?.trim()) {
    console.error('Set OPENROUTER_API_KEY in .dev.vars before running the local summary job.')
    process.exitCode = 1
  } else {
    const batches = process.argv.includes('--all') ? 40 : 1
    let total = 0
    for (let i = 0; i < batches; i++) {
      const count = await summarize(env)
      total += count
      if (!count) break
      console.log('Summarized ' + total + ' local stories.')
      if (i + 1 < batches) await wait(3500)
    }
    const row = await env.DB.prepare(
      'SELECT COUNT(*) AS pending FROM articles WHERE aiSummary IS NULL AND publishedAt >= ?',
    )
      .bind(new Date(Date.now() - 90 * 86400000).toISOString())
      .first()
    console.log(row.pending + ' stories still awaiting a summary.')
  }
} finally {
  await dispose()
}
