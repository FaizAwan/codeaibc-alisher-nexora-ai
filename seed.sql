-- NEXORA AI — API key settings (server-side only; never exposed to the browser)
-- HOW TO ADD YOUR KEY: replace REPLACE_WITH_YOUR_REAL_KEY below with your real
-- OpenAI (or compatible provider) key inside this studio, then press Publish.
-- Keys placed here live on the server/PostgreSQL side only.
INSERT INTO app_settings (name, value) VALUES
  ('image_api_key', 'REPLACE_WITH_YOUR_REAL_KEY'),
  ('llm_api_key',   'REPLACE_WITH_YOUR_REAL_KEY')
ON CONFLICT (name) DO NOTHING;