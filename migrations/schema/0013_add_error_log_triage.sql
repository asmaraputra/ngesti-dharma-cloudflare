-- Add Gemini Decision 1 triage metadata columns to error_logs
ALTER TABLE error_logs ADD COLUMN triage_category TEXT;
ALTER TABLE error_logs ADD COLUMN triage_urgency REAL;
ALTER TABLE error_logs ADD COLUMN triage_ambiguous INTEGER;
ALTER TABLE error_logs ADD COLUMN triage_updated_at TEXT;

CREATE INDEX IF NOT EXISTS idx_error_logs_triage_category ON error_logs(triage_category);
