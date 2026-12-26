import type { Source } from '../worker/types.ts'

export type Project = Pick<Source, 'slug' | 'name' | 'category' | 'ecosystem' | 'repo' | 'url' | 'status'> &
  Partial<Pick<Source, 'error' | 'checkedAt' | 'type'>> & {
    site?: string
    coverage?: string
  }

const clouds = [
  {
    slug: 'aws',
    name: 'AWS',
    aliases: ['aws', 'aws-news', 'amazon-web-services', 'aws-blog'],
    coverage: 'AWS',
    site: 'https://aws.amazon.com/',
  },
  {
    slug: 'gcp',
    name: 'Google Cloud (GCP)',
    aliases: ['gcp', 'google-cloud', 'google-cloud-platform', 'google-cloud-blog'],
    coverage: 'Google Cloud',
    site: 'https://cloud.google.com/',
  },
  {
    slug: 'azure',
    name: 'Microsoft Azure',
    aliases: ['azure', 'microsoft-azure', 'azure-blog', 'azure-news'],
    coverage: 'Azure',
    site: 'https://azure.microsoft.com/',
  },
]

export function projectsFor(sources: Source[]): Project[] {
  const services = clouds.map(({ slug, name, aliases, site, coverage }) => {
    const feed = sources.find((s) => aliases.includes(s.slug))
    return {
      slug: feed?.slug || slug,
      name,
      category: 'Cloud',
      ecosystem: 'Infrastructure',
      repo: feed?.repo || '',
      status: feed?.status || '',
      url: feed?.url || '',
      site,
      coverage,
    }
  })
  return [
    ...sources.filter((s) => (s.repo || s.type === 'github') && !services.some((c) => c.slug === s.slug)),
    ...services,
  ].sort((a, b) => a.name.localeCompare(b.name))
}

// Relationships are reciprocal. Earlier groups and earlier neighbours take priority.
const groups = [
  'next-js react typescript node-js tailwind-css',
  'react next-js react-router react-native tanstack-query redux zustand material-ui preact',
  'vue-js nuxt vite typescript',
  'svelte sveltekit vite typescript',
  'angular angular-material typescript',
  'astro vite react vue-js svelte solidjs',
  'expo react-native react flutter',
  'electron node-js tauri rust',
  'express node-js fastify nestjs koa hono socket-io',
  'node-js v8 typescript bun deno',
  'npm pnpm yarn node-js bun',
  'vite vitest rollup esbuild webpack',
  'playwright cypress puppeteer jest vitest',
  'typescript eslint prettier biome zod',
  'prisma drizzle-orm postgresql mysql sqlite',
  'graphql-js react axios tanstack-query',
  'tailwind-css bootstrap material-ui',
  'chart-js d3-js three-js',
  'spring-boot spring-framework spring-security spring-data-jpa hibernate-orm openjdk',
  'spring-boot spring-cloud spring-batch spring-kafka spring-graphql reactor-core',
  'spring-ai langchain4j mcp-java-sdk mcp-typescript-sdk spring-boot',
  'quarkus graalvm micronaut-core helidon jakarta-ee',
  'openjdk temurin-25 graalvm kotlin scala-3 groovy clojure',
  'scala scala-3 sbt play-framework',
  'kotlin ktor gradle openjdk',
  'gradle apache-maven gradle-profiler bazel',
  'junit mockito testcontainers spring-boot',
  'jooq hibernate-orm spring-data-jpa hikaricp flyway liquibase',
  'log4j logback slf4j',
  'jackson-databind gson mapstruct lombok',
  'netty reactor-core vert-x-web grpc-java',
  'retrofit okhttp kotlin',
  'micrometer opentelemetry-java prometheus grafana',
  'apache-tomcat jetty spring-boot jakarta-ee',
  'wildfly glassfish open-liberty jakarta-ee',
  'redisson jedis redis',
  'elasticsearch opensearch lucene',
  'postgresql mysql mariadb sqlite cockroachdb timescaledb',
  'mysql vitess percona-server tidb',
  'redis valkey dragonfly',
  'mongodb couchdb neo4j surrealdb',
  'tikv tidb rocksdb foundationdb',
  'cassandra scylladb hbase',
  'clickhouse duckdb druid pinot',
  'apache-kafka spring-kafka pulsar rabbitmq nats',
  'spark flink apache-kafka hbase avro parquet-java',
  'grafana prometheus influxdb',
  'python django flask fastapi pydantic',
  'fastapi starlette uvicorn pydantic sqlalchemy',
  'django celery gunicorn postgresql',
  'flask gunicorn sqlalchemy',
  'python numpy pandas scipy matplotlib',
  'python scrapy requests tornado',
  'ruby ruby-on-rails',
  'php laravel symfony',
  'go gin echo fiber',
  'rust cargo axum actix-web',
  'elixir phoenix erlang gleam',
  'dart flutter swift',
  'net-runtime asp-net-core roslyn',
  'aws gcp azure terraform pulumi',
  'terraform opentofu pulumi ansible',
  'kubernetes helm docker-compose containerd kustomize argo-cd',
  'kubernetes k3s minikube kind etcd coredns',
  'docker-compose moby podman containerd trivy',
  'nginx caddy apache-http-server haproxy traefik envoy',
  'istio envoy kubernetes',
  'vault consul terraform',
  'git github-cli github-actions-runner jenkins',
  'neovim vs-code zed tmux',
  'ripgrep bat jq yq',
  'bun setup-bun',
  'javalin dropwizard jetty jackson-databind',
  'flow wicket struts jakarta-ee apache-tomcat',
  'camel spring-boot apache-kafka rabbitmq',
  'keycloak spring-security quarkus',
  'guava commons-lang commons-io vavr',
  'caffeine guava redis',
  'resilience4j bucket4j spring-cloud',
  'jsoup okhttp commons-io',
  'zig llvm rust nim crystal',
  'julia numpy scipy matplotlib',
  'ocaml ghcup scala-3 clojure',
  'lua neovim nginx redis',
  'ember-js alpine-js lit marko preact',
  'pyramid flask django',
  'minio aws gcp azure',
  'lodash date-fns typescript',

  'hacker-news dev-community lobsters',
  'netflix-techblog spring-cloud spring-boot apache-kafka',
  'mozilla-hacks webkit-blog v8 rust',
  'martin-fowler junit testcontainers git',
  'cisa-kev nvd github-maven-advisories github-security debian-security krebs-on-security',
].map((row) => row.split(' '))

const blogProjects: Record<string, string> = {
  'inside-java': 'openjdk',
  'oracle-java-blog': 'openjdk',
  'openjdk-jeps': 'openjdk',
  'spring-blog': 'spring-boot',
  'the-go-blog': 'go',
  'python-insider': 'python',
  'docker-blog': 'docker-compose',
  'jetbrains-kotlin': 'kotlin',
  'net-blog': 'net-runtime',
  'cloudflare-blog': 'aws',
  'github-blog': 'github-cli',
}
export function companionsFor(current: Project, sources: Source[], projects: Project[]) {
  const base = current.slug.replace(/-(blog|news)$/, '')
  const key =
    clouds.find((c) => c.aliases.includes(current.slug))?.slug ||
    blogProjects[current.slug] ||
    (projects.some((p) => p.slug === base) ? base : current.slug)
  const known = new Map<string, Project>(sources.map((s) => [s.slug, s]))
  for (const project of projects) {
    const cloud = clouds.find((c) => c.aliases.includes(project.slug))
    known.set(cloud?.slug || project.slug, project)
  }
  const links = new Map<string, Project>()
  function add(p?: Project) {
    if (p && p.slug !== current.slug && links.size < 6) links.set(p.slug, p)
  }
  if (key !== current.slug) add(known.get(key))
  const related = groups.filter((group) => group.includes(key))
  for (const group of related.filter((g) => g[0] === key)) for (const slug of group) add(known.get(slug))
  for (const group of related) for (const slug of group) add(known.get(slug))
  // Custom catalogues and less common projects still get peers from their own ecosystem.
  if (!links.size) {
    const peers = projects.filter((p) => p.category === current.category && p.ecosystem === current.ecosystem)
    const index = peers.findIndex((p) => p.slug === current.slug)
    for (let n = 1; n <= peers.length; n++) add(peers[(index + n) % peers.length])
  }
  if (!links.size) {
    for (const p of projects)
      if (
        p.ecosystem === current.ecosystem &&
        !['Engineering', 'Languages', 'Web'].includes(current.ecosystem)
      )
        add(p)
  }
  return [...links.values()]
}
