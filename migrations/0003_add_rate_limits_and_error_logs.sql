-- Migration: Add rate_limits and error_logs tables
-- Created: 2025-11-20

-- Rate limiting table for persistent rate limiting across worker instances
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  reset_at INTEGER NOT NULL
);

-- Index for efficient cleanup of expired records
CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at);

-- Error logs table for persistent client error tracking
CREATE TABLE IF NOT EXISTS error_logs (
  id TEXT PRIMARY KEY,
  message TEXT NOT NULL,
  stack TEXT,
  url TEXT,
  user_agent TEXT,
  timestamp TEXT NOT NULL,
  severity TEXT DEFAULT 'error',
  component_stack TEXT,
  source TEXT,
  lineno INTEGER,
  colno INTEGER
);

-- Index for efficient querying by timestamp
CREATE INDEX IF NOT EXISTS idx_error_logs_timestamp ON error_logs(timestamp DESC);

-- Index for filtering by severity
CREATE INDEX IF NOT EXISTS idx_error_logs_severity ON error_logs(severity);
