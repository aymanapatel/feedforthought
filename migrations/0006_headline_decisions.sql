ALTER TABLE articles ADD COLUMN promotionProbability REAL CHECK (promotionProbability BETWEEN 0 AND 1);
ALTER TABLE articles ADD COLUMN promotionRetryAt INTEGER NOT NULL DEFAULT 0;
CREATE INDEX pending_headlines ON articles(promotionRetryAt, publishedAt DESC)
  WHERE promotionProbability IS NULL;
