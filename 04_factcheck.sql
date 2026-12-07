-- Step 5: fact-checking and drafting. Idempotent, so it also works on an existing database.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS processed_at timestamptz;
ALTER TABLE facts ADD COLUMN IF NOT EXISTS checked_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE fact_evidence ADD COLUMN IF NOT EXISTS claim_text text;   -- the source's claim in our own words; shown when a claim is disputed
INSERT INTO categories (slug, names) VALUES ('science', '{"en":"Science","ar":"العلوم"}') ON CONFLICT (slug) DO NOTHING;
