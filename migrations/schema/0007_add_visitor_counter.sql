-- Migration: Add visitor counter table
-- Tracks total and daily unique visitors

CREATE TABLE IF NOT EXISTS visitor_stats (
  id TEXT PRIMARY KEY DEFAULT 'global',
  total_visitors INTEGER DEFAULT 0,
  today_visitors INTEGER DEFAULT 0,
  last_reset_date TEXT
);

-- Table to track daily visitor hashes to prevent duplicate counting
CREATE TABLE IF NOT EXISTS visitor_hashes (
  hash TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Index for efficient date-based cleanup
CREATE INDEX IF NOT EXISTS idx_visitor_hashes_date ON visitor_hashes(date);

-- Initialize global stats row
INSERT OR IGNORE INTO visitor_stats (id, total_visitors, today_visitors, last_reset_date)
VALUES ('global', 0, 0, date('now'));
