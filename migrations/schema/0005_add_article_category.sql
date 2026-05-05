-- Add category column to articles table
ALTER TABLE articles ADD COLUMN category TEXT;

-- Create index for category filtering
CREATE INDEX IF NOT EXISTS idx_articles_category ON articles(category);

-- Categories table for user-defined categories
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_categories_name ON categories(name);
