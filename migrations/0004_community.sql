ALTER TABLE articles ADD COLUMN discussionUrl TEXT;
ALTER TABLE articles ADD COLUMN points INTEGER;
ALTER TABLE articles ADD COLUMN commentCount INTEGER;
CREATE INDEX source_timeline ON articles(sourceSlug, publishedAt DESC);

-- Upgrade only the two built-in subscriptions. Keep custom feed URLs intact.
UPDATE sources SET url='https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=12',
  nextPoll=0, etag=NULL, modified=NULL
WHERE slug='hacker-news' AND url='https://hn.algolia.com/api/v1/search_by_date?tags=story&hitsPerPage=12';
UPDATE sources SET url='https://lobste.rs/hottest.json', type='lobsters',
  nextPoll=0, etag=NULL, modified=NULL
WHERE slug='lobsters' AND url='https://lobste.rs/rss';
