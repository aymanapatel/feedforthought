import colors from './marks.json' with { type: 'json' }
import type { Article } from '../worker/types.ts'

const palette: Record<string, string> = { ...colors, aws: '#ee9314', azure: '#0078d4', java: '#D64329' }
const aliases: Record<string, string> = {
  'amazon-web-services': 'aws',
  gcp: 'googlecloud',
  'google-cloud-platform': 'googlecloud',
  'microsoft-azure': 'azure',
  'inside-java': 'java',
  'oracle-java': 'java',
  foojay: 'java',
  'java-code-geeks': 'java',
  'infoq-java': 'java',
  'openjdk-jeps': 'java',
  jdk: 'java',
  jvm: 'java',
  openjdk: 'java',
  rails: 'rubyonrails',
  net: 'dotnet',
  'net-runtime': 'dotnet',
  'jetbrains-kotlin': 'kotlin',
  'jetbrains-intellij-idea': 'intellijidea',
  'netflix-techblog': 'netflix',
  'the-go': 'go',
  golang: 'go',
  node: 'nodedotjs',
  postgres: 'postgresql',
  'python-insider': 'python',
  'scala-3': 'scala',
  sveltekit: 'svelte',
  vue: 'vuedotjs',
  rollup: 'rollupdotjs',
  'hacker-news': 'ycombinator',
  'dev-community': 'devdotto',
  'github-security': 'github',
  'github-maven-advisories': 'apachemaven',
  'c-plus-plus': 'cplusplus',
  'c-sharp': 'dotnet',
  mcp: 'modelcontextprotocol',
  wasm: 'webassembly',
  'react-native': 'react',
  'tanstack-query': 'react',
}
export function markFor(value: string) {
  if (Object.hasOwn(aliases, value)) return aliases[value]
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .replace(/-(blog|news)$/, '')
  const compact = slug.replaceAll('-', '')
  if (Object.hasOwn(aliases, slug)) return aliases[slug]
  if (slug.startsWith('mcp-')) return 'modelcontextprotocol'
  const found = [compact, slug.replaceAll('-', 'dot'), 'apache' + compact].find((k) =>
    Object.hasOwn(palette, k),
  )
  if (found) return found
  if (slug.startsWith('spring-')) return 'spring'
}
const subjects =
  /\b(?:aws|google cloud|gcp|azure|spring boot|spring security|spring|java(?:script)?|openjdk|jdk|jvm|kotlin|rust|python|node\.js|typescript|react|vue(?:\.js)?|next\.js|angular|postgres(?:ql)?|mysql|mongodb|redis|sqlite|docker|kubernetes|cloudflare|linux|go(?:lang)?|php|ruby|rails|flutter|swift|git(?:hub)?|gradle|maven|scala|nginx|zig|deno|quarkus|vite|mcp|wasm|apache kafka|elasticsearch|svelte|grafana|bun|apple|android|debian|openssl)\b/i
const accents: Record<string, string> = {
  java: '#d64329',
  postgresql: '#386aa4',
  cloudflare: '#eb7825',
  rust: '#bd5226',
  spring: '#609440',
  springboot: '#609440',
  kotlin: '#8857b6',
  python: '#3675a3',
  docker: '#1776aa',
  react: '#16879c',
  javascript: '#d19b20',
  github: '#6d6291',
  redis: '#cc3826',
}
export function brandFor(a: Article) {
  const mention = a.title.match(subjects)?.[0]
  const source = markFor(a.sourceSlug)
  const topic = markFor(a.primaryTopic)
  const named = mention && markFor(mention)
  const logo = (a.release && source) || named || topic || source
  const accent = logo && (accents[logo] || palette[logo])
  return {
    logo,
    accent:
      accent && !/^#(?:[0-2]\w){3}$|^#(?:[d-f]\w){3}$/i.test(accent)
        ? accent
        : a.security
          ? '#b83a29'
          : '#537b77',
  }
}
