-- NEXORA AI — API key settings (server-side only; never exposed to the browser)
-- HOW TO ADD YOUR KEY: replace REPLACE_WITH_YOUR_REAL_KEY below with your real
-- OpenAI (or compatible provider) key inside this studio, then press Publish.
--
-- IMPORTANT: this is now an UPSERT. The previous version used ON CONFLICT DO
-- NOTHING, which silently kept the old placeholder row in PostgreSQL even after
-- a real key was pasted here — that was the cause of the persistent
-- "API key missing" error on the published site.
-- The WHERE clause protects an already-saved real key from being overwritten
-- by the placeholder if the project is republished before the key is edited.
INSERT INTO app_settings (name, value) VALUES
  ('image_api_key', 'REPLACE_WITH_YOUR_REAL_KEY'),
  ('llm_api_key',   'REPLACE_WITH_YOUR_REAL_KEY')
ON CONFLICT (name) DO UPDATE
  SET value = EXCLUDED.value,
      updated_at = now()
  WHERE position('REPLACE_WITH' in EXCLUDED.value) = 0;