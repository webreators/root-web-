import { db } from "../lib/db";
import { askJson, models } from "./llm";

type Doc = { title: string; summary: string; body_md: string; infobox: Record<string, string> };
type Ref = { n: number; title: string; url: string; publisher: string };

const DRAFT = `You write neutral, plain-English encyclopedia articles using ONLY the numbered facts provided.
Rules: your own words; every paragraph must carry citation markers like [1] or [2][3] that use the source numbers given for its facts; add nothing beyond the facts; up to 3 "## Heading" sections.
Return only JSON: {"title":"...","summary":"one sentence, no markers","body_md":"paragraphs separated by blank lines","infobox":{"Label":"value"}}`;

const TRANSLATE = `Translate this encyclopedia article into Modern Standard Arabic. Keep every [n] marker, the "## " heading syntax and paragraph breaks unchanged.
Return only JSON with the same keys: {"title","summary","body_md","infobox"} (translate infobox keys and values).`;

// No source, no publication: every paragraph needs a marker and every marker must point at a real reference.
const cited = (body: string, n: number) => {
  const paras = body.split(/\n{2,}/).filter((p) => !p.startsWith("## "));
  return paras.length > 0 && paras.every((p) => /\[\d+\]/.test(p)) && [...body.matchAll(/\[(\d+)\]/g)].every((m) => +m[1] >= 1 && +m[1] <= n);
};

// Candidates: facts changed since the newest revision, and no edit already waiting for review.
const CANDIDATES = `
  SELECT a.id, a.slug, a.sensitive,
    (l.pub IS NOT NULL AND EXISTS (SELECT 1 FROM facts f WHERE f.article_id = a.id AND f.lang = 'en'
       AND f.status IN ('disputed','false') AND f.checked_at > l.pub)) AS correction
  FROM articles a
  LEFT JOIN LATERAL (
    SELECT max(created_at) FILTER (WHERE status = 'published') AS pub, max(created_at) AS last, bool_or(status = 'pending_review') AS open
    FROM revisions r WHERE r.article_id = a.id AND r.lang = 'en') l ON true
  WHERE NOT COALESCE(l.open, false)
    AND EXISTS (SELECT 1 FROM facts f WHERE f.article_id = a.id AND f.lang = 'en'
                AND f.status IN ('verified','disputed','false') AND f.checked_at > COALESCE(l.last, '-infinity'))`;

async function save(articleId: number, lang: string, d: Doc, refs: Ref[], conf: number, reason: string | null, note: string, author: string) {
  const { rows: [r] } = await db.query(
    `INSERT INTO revisions (article_id, lang, title, summary, body_md, infobox, refs, confidence, status, author, parent_id, note)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
       (SELECT id FROM revisions WHERE article_id = $1 AND lang = $2 AND status = 'published' ORDER BY created_at DESC LIMIT 1), $11)
     RETURNING id`,
    [articleId, lang, d.title, d.summary, d.body_md, JSON.stringify(d.infobox ?? {}), JSON.stringify(refs), conf,
     reason ? "pending_review" : "published", author, note]);
  if (reason) await db.query(`INSERT INTO review_queue (revision_id, reason) VALUES ($1, $2)`, [r.id, reason]);
}

export async function draftAll() {
  const { rows } = await db.query(CANDIDATES);
  let drafted = 0;
  for (const a of rows) {
    try {
      const { rows: facts } = await db.query(
        `SELECT id, statement, confidence::float AS confidence FROM facts WHERE article_id = $1 AND lang = 'en' AND status = 'verified' ORDER BY id`, [a.id]);
      if (!facts.length) continue; // nothing verified, nothing to publish
      const { rows: ev } = await db.query(
        `SELECT e.fact_id, e.source_url AS url, d.title, s.name AS publisher FROM fact_evidence e
         JOIN documents d ON d.id = e.document_id JOIN sources s ON s.id = d.source_id
         WHERE e.fact_id = ANY($1) AND e.stance = 'supports' ORDER BY e.source_url`, [facts.map((f) => f.id)]);
      const refs: Ref[] = [];
      const num = (e: { url: string; title: string; publisher: string }) => {
        let i = refs.findIndex((r) => r.url === e.url);
        if (i < 0) i = refs.push({ n: refs.length + 1, title: e.title, url: e.url, publisher: e.publisher }) - 1;
        return i + 1;
      };
      const lines = facts.map((f) => `- ${f.statement} [sources: ${ev.filter((e) => e.fact_id === f.id).map((e) => num(e)).join(", ")}]`).join("\n");

      const en = await askJson<Doc>(models.draft, DRAFT, `Topic: ${a.slug}\nFacts:\n${lines}`, 2500);
      if (!cited(en.body_md, refs.length)) { console.error(`${a.slug}: draft failed the citation check`); continue; }

      const conf = +(facts.reduce((s, f) => s + f.confidence, 0) / facts.length).toFixed(2);
      // Human review: corrections to published text, sensitive topics, low confidence.
      const reason = a.correction ? "correction" : a.sensitive ? "sensitive" : conf < 0.7 ? "low_confidence" : null;
      await save(a.id, "en", en, refs, conf, reason,
        reason === "correction" ? "Redrafted after a claim became disputed or false" : "Drafted from verified facts", "bot:nightly");
      drafted++;
      try {
        const ar = await askJson<Doc>(models.draft, TRANSLATE, JSON.stringify(en), 3000);
        if (cited(ar.body_md, refs.length)) await save(a.id, "ar", ar, refs, conf, reason, "Machine translation of the English revision", "bot:translate");
      } catch (e) { console.error(`${a.slug} (ar):`, (e as Error).message); }
    } catch (e) {
      console.error(`${a.slug}:`, (e as Error).message);
    }
  }
  return { candidates: rows.length, drafted };
}
