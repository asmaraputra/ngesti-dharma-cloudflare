-- Add metadata fields to books table for richer presentation and filtering
ALTER TABLE books ADD COLUMN author TEXT;
ALTER TABLE books ADD COLUMN description TEXT;
ALTER TABLE books ADD COLUMN category TEXT;
ALTER TABLE books ADD COLUMN year INTEGER;

CREATE INDEX IF NOT EXISTS idx_books_category ON books(category);
