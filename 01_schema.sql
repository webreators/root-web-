-- Root Web schema (PostgreSQL 14+)
CREATE TYPE rev_status AS ENUM ('draft','pending_review','published','rejected');
CREATE TYPE claim_status AS ENUM ('unverified','verified','disputed','false');

CREATE TABLE categories (
  id serial PRIMARY KEY,
  slug text UNIQUE NOT NULL,
  parent_id int REFERENCES categories(id),
  names jsonb NOT NULL                        -- {"en":"Physics","ar":"الفيزياء"}
);

CREATE TABLE articles (
  id serial PRIMARY KEY,
  slug text UNIQUE NOT NULL,
  category_id int REFERENCES categories(id),
  sensitive boolean NOT NULL DEFAULT false,   -- health/law/politics/living people: always human review
  featured_on date,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Every edit is a new row: history, diff (vs parent_id) and revert (copy an old row) come for free.
CREATE TABLE revisions (
  id bigserial PRIMARY KEY,
  article_id int NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  lang text NOT NULL CHECK (lang IN ('en','ar')),
  title text NOT NULL,
  summary text NOT NULL,
  body_md text NOT NULL,                      -- "## Heading" sections, citations as [1]
  infobox jsonb NOT NULL DEFAULT '{}',
  refs jsonb NOT NULL DEFAULT '[]',           -- [{n,title,url,publisher}]
  confidence numeric(3,2) NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  status rev_status NOT NULL DEFAULT 'draft',
  author text NOT NULL,                       -- 'bot:nightly' or an admin
  parent_id bigint REFERENCES revisions(id),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON revisions (article_id, lang, created_at DESC);

CREATE VIEW current_revisions AS
  SELECT DISTINCT ON (article_id, lang) * FROM revisions
  WHERE status = 'published' ORDER BY article_id, lang, created_at DESC;

CREATE TABLE article_links (                  -- related articles
  from_id int REFERENCES articles(id) ON DELETE CASCADE,
  to_id int REFERENCES articles(id) ON DELETE CASCADE,
  PRIMARY KEY (from_id, to_id)
);

CREATE TABLE sources (
  id serial PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('open_api','news','gov','web','dataset','social')),
  base_url text UNIQUE NOT NULL,
  tier smallint NOT NULL CHECK (tier BETWEEN 1 AND 4),  -- 1 peer-reviewed/official, 2 major news, 3 blogs, 4 forums/social
  reliability numeric(3,2) NOT NULL,
  license text,
  blocked boolean NOT NULL DEFAULT false
);

CREATE TABLE documents (                      -- collected items, deduplicated by hash
  id bigserial PRIMARY KEY,
  source_id int NOT NULL REFERENCES sources(id),
  url text NOT NULL,
  lang text,
  title text,
  content_hash text UNIQUE NOT NULL,
  license text,
  collected_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE facts (
  id bigserial PRIMARY KEY,
  article_id int REFERENCES articles(id) ON DELETE CASCADE,
  lang text NOT NULL,
  statement text NOT NULL,                    -- own-words summary, never verbatim
  status claim_status NOT NULL DEFAULT 'unverified',
  confidence numeric(3,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE fact_evidence (                  -- publish only with 2+ independent supporting rows
  fact_id bigint REFERENCES facts(id) ON DELETE CASCADE,
  document_id bigint REFERENCES documents(id),
  source_url text NOT NULL,
  collected_at timestamptz NOT NULL,
  license text,
  reliability numeric(3,2) NOT NULL,
  stance text NOT NULL DEFAULT 'supports' CHECK (stance IN ('supports','contradicts')),
  PRIMARY KEY (fact_id, source_url)
);

CREATE TABLE social_signals (                 -- aggregated claims only: no authors, no profiles
  id bigserial PRIMARY KEY,
  platform text NOT NULL,
  topic text NOT NULL,
  claim_text text,
  post_hash text,                             -- salted hash, used only to purge when the post is deleted
  mentions int NOT NULL DEFAULT 1,
  credibility numeric(3,2) NOT NULL DEFAULT 0,        -- after bot/spam scoring
  state claim_status NOT NULL DEFAULT 'unverified',   -- unverified = "Needs verification" queue
  linked_fact_id bigint REFERENCES facts(id),
  first_seen timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE review_queue (
  id bigserial PRIMARY KEY,
  revision_id bigint REFERENCES revisions(id) ON DELETE CASCADE,
  fact_id bigint REFERENCES facts(id) ON DELETE CASCADE,
  reason text NOT NULL,                       -- low_confidence | sensitive | user_report
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open','approved','rejected')),
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (revision_id IS NOT NULL OR fact_id IS NOT NULL)
);

CREATE TABLE error_reports (
  id bigserial PRIMARY KEY,
  article_id int REFERENCES articles(id) ON DELETE CASCADE,
  lang text,
  message text NOT NULL,
  state text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE pipeline_runs (                  -- nightly run log
  id bigserial PRIMARY KEY,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'running',
  stages jsonb NOT NULL DEFAULT '[]',         -- [{stage, ok, count, ms, error}]
  log text
);
