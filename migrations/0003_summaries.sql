-- Existing articles enter the same backlog as new feed items. Keep the publisher text intact.
ALTER TABLE articles ADD COLUMN aiSummary TEXT;
ALTER TABLE articles ADD COLUMN summaryRetryAt INTEGER NOT NULL DEFAULT 0;
CREATE INDEX pending_summaries ON articles(summaryRetryAt, publishedAt DESC) WHERE aiSummary IS NULL;
