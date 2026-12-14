-- NEXORA AI — server-side settings for API keys (PostgreSQL, re-runnable)
CREATE TABLE IF NOT EXISTS app_settings (
  name  TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);