import assert from 'node:assert/strict'
import { test } from 'node:test'
import questions from '../data/interviews.json' with { type: 'json' }
import problems from '../data/interview-coding.json' with { type: 'json' }

test('practice prompts have distinct progress keys, sources and answer guidance', () => {
  assert.ok(questions.length)
  assert.equal(new Set(questions.map((q) => q.id)).size, questions.length)
  for (const q of questions) {
    assert.ok(q.id && q.company && q.topic && q.title && q.prompt && q.followUp)
    assert.ok(q.checklist.length && q.checklist.every((line) => line.trim()))
    assert.ok(['Reported topic', 'Tailored exercise'].includes(q.kind))
    assert.equal(new URL(q.source).protocol, 'https:')
  }
})

test('the coding snapshot contains unique problem links per covered company', () => {
  const companies = new Set(questions.map((q) => q.company))
  const seen = new Set<string>()
  assert.ok(problems.length)
  for (const problem of problems) {
    assert.ok(companies.has(problem.company))
    assert.ok(problem.title && ['easy', 'medium', 'hard'].includes(problem.difficulty))
    assert.match(problem.url, /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/?$/)
    seen.add(problem.company + ':' + problem.url.replace(/\/$/, ''))
  }
  assert.equal(seen.size, problems.length)
})
