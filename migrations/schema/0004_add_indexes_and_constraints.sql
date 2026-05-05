-- Migration: Add indexes for performance optimization
-- Created: 2025-11-20

-- Articles table indexes
CREATE INDEX IF NOT EXISTS idx_articles_slug ON articles(slug);
CREATE INDEX IF NOT EXISTS idx_articles_date ON articles(date DESC);

-- Gallery table indexes
CREATE INDEX IF NOT EXISTS idx_gallery_created ON gallery_images(created_at DESC);

-- Rate limits cleanup index (for expired records)
CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at);

-- Error logs indexes
CREATE INDEX IF NOT EXISTS idx_error_logs_timestamp ON error_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_severity ON error_logs(severity);

-- Add updated_at column tracking if not exists (for audit)
-- ALTER TABLE articles ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP;
-- ALTER TABLE gallery_images ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP;
