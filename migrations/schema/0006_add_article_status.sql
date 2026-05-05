-- Add status column to articles table for draft/published support
ALTER TABLE articles ADD COLUMN status TEXT DEFAULT 'published';

-- Create index for status filtering
CREATE INDEX IF NOT EXISTS idx_articles_status ON articles(status);
