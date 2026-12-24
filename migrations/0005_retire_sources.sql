-- Articles cascade on source deletion. Match URLs to preserve custom feeds with the same slug.
DELETE FROM sources WHERE url IN (
  'https://www.javacodegeeks.com/feed',
  'https://github.com/sqlite/sqlite/commits/master.atom',
  'https://dev.to/api/articles?per_page=12',
  'https://github.com/spring-projects/spring-ai/releases.atom',
  'https://github.com/langchain4j/langchain4j/releases.atom',
  'https://github.com/modelcontextprotocol/java-sdk/releases.atom',
  'https://github.com/haskell/ghcup-hs/releases.atom',
  'https://github.com/gradle/gradle-profiler/releases.atom',
  'https://github.com/oven-sh/setup-bun/releases.atom',
  'https://github.com/modelcontextprotocol/typescript-sdk/releases.atom'
);
