CREATE TABLE sources (
  slug TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, ecosystem TEXT NOT NULL,
  type TEXT NOT NULL, url TEXT NOT NULL, repo TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', checkedAt TEXT, lastSuccess TEXT, error TEXT,
  failures INTEGER NOT NULL DEFAULT 0, nextPoll INTEGER NOT NULL DEFAULT 0, etag TEXT, modified TEXT
);
CREATE INDEX due ON sources(nextPoll);
CREATE TABLE articles (
  id TEXT PRIMARY KEY, sourceSlug TEXT NOT NULL REFERENCES sources(slug) ON DELETE CASCADE,
  sourceName TEXT NOT NULL, domain TEXT NOT NULL, url TEXT NOT NULL,
  title TEXT NOT NULL, summary TEXT NOT NULL, author TEXT NOT NULL,
  primaryTopic TEXT NOT NULL, topics TEXT NOT NULL, releaseProject TEXT, releaseVersion TEXT,
  release INTEGER NOT NULL, clusterId TEXT NOT NULL, importanceScore INTEGER NOT NULL,
  publishedAt TEXT NOT NULL, category TEXT NOT NULL, security INTEGER NOT NULL, severity TEXT
);
CREATE INDEX timeline ON articles(publishedAt DESC);
CREATE INDEX clusters ON articles(clusterId, publishedAt DESC);
CREATE INDEX project ON articles(sourceSlug, publishedAt DESC);
CREATE INDEX releases ON articles(release, publishedAt DESC);
CREATE INDEX advisories ON articles(security, publishedAt DESC);
