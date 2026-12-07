-- Step 4: collection. Idempotent, so it also works on an existing database.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS excerpt text;   -- cleaned extraction input; never shown on public pages
ALTER TABLE sources ADD COLUMN IF NOT EXISTS adapter text;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS config jsonb NOT NULL DEFAULT '{}';   -- {"feeds": [...]}

INSERT INTO sources (name, kind, base_url, tier, reliability, license, adapter, config) VALUES
('arXiv', 'open_api', 'https://export.arxiv.org', 1, 0.70, 'CC0 (metadata)', 'arxiv',
 '{"feeds":["astro-ph.EP","quant-ph","cond-mat.mtrl-sci","physics.ao-ph","q-bio.GN","physics.bio-ph","hep-ph"]}'),
('OpenAlex', 'open_api', 'https://api.openalex.org', 1, 0.85, 'CC0', 'openalex',
 '{"feeds":["climate change","CRISPR gene editing","exoplanet atmospheres","battery materials","quantum computing","marine biodiversity","fusion energy"]}'),
('Crossref', 'open_api', 'https://api.crossref.org', 1, 0.85, 'Metadata freely reusable', 'crossref',
 '{"feeds":["climate change","CRISPR","exoplanet","solid-state battery","quantum error correction","coral reef","plasma confinement"]}')
ON CONFLICT (base_url) DO NOTHING;
