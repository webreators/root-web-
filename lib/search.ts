import { db } from "./db";

export type Hit = { slug: string; title: string; summary: string };

// Meilisearch first (index "articles", filterable attribute "lang"); Postgres fallback until the indexing job exists.
export async function search(q: string, lang: string): Promise<Hit[]> {
  if (!q.trim()) return [];
  try {
    const r = await fetch(`${process.env.MEILI_URL}/indexes/articles/search`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.MEILI_KEY}` },
      body: JSON.stringify({ q, filter: `lang = ${JSON.stringify(lang)}`, limit: 20 }),
      cache: "no-store",
    });
    if (r.ok) return (await r.json()).hits;
  } catch {}
  const { rows } = await db.query(
    `SELECT a.slug, r.title, r.summary FROM current_revisions r JOIN articles a ON a.id = r.article_id
     WHERE r.lang = $1 AND (r.title ILIKE $2 OR r.summary ILIKE $2) LIMIT 20`,
    [lang, `%${q}%`]
  );
  return rows;
}
