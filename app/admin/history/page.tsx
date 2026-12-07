import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { diff } from "@/lib/diff";
import { requireAdmin } from "@/lib/guard";

export const dynamic = "force-dynamic";

// Reverting never rewrites history: it publishes a new revision that copies an older published one.
async function revert(fd: FormData) {
  "use server";
  const by = await requireAdmin();
  await db.query(
    `INSERT INTO revisions (article_id, lang, title, summary, body_md, infobox, refs, confidence, status, author, parent_id, note)
     SELECT o.article_id, o.lang, o.title, o.summary, o.body_md, o.infobox, o.refs, o.confidence, 'published'::rev_status, $2,
            (SELECT c.id FROM revisions c WHERE c.article_id = o.article_id AND c.lang = o.lang AND c.status = 'published' ORDER BY c.created_at DESC LIMIT 1),
            'Revert to revision ' || o.id
     FROM revisions o WHERE o.id = $1 AND o.status = 'published'`,
    [Number(fd.get("id")), by]
  );
  revalidatePath("/admin/history");
}

const parts = (t?: string, s?: string, b?: string) => [t ?? "", s ?? "", ...(b ?? "").split(/\n{2,}/)].filter(Boolean);

export default async function History({ searchParams }: { searchParams: Promise<{ slug?: string; lang?: string }> }) {
  const { slug = "", lang = "en" } = await searchParams;
  const { rows } = await db.query(
    `SELECT r.*, p.title AS ptitle, p.summary AS psummary, p.body_md AS pbody
     FROM revisions r JOIN articles a ON a.id = r.article_id LEFT JOIN revisions p ON p.id = r.parent_id
     WHERE a.slug = $1 AND r.lang = $2 ORDER BY r.created_at DESC`, [slug, lang]);
  return (
    <main className="wide">
      <h1>History: {slug} ({lang})</h1>
      {rows.length === 0 && <p>No revisions found. Open this page from the review queue.</p>}
      {rows.map((r) => (
        <details key={r.id}>
          <summary>
            #{r.id}, {new Date(r.created_at).toISOString().slice(0, 16).replace("T", " ")} UTC, {r.status}, by {r.author},
            confidence {Math.round(Number(r.confidence) * 100)}%{r.note ? `, ${r.note}` : ""}
          </summary>
          <div className="diff">
            {diff(parts(r.ptitle, r.psummary, r.pbody), parts(r.title, r.summary, r.body_md)).map((o, i) => (
              <p key={i} dir="auto" className={o.t === "+" ? "add" : o.t === "-" ? "del" : ""}>{o.s}</p>
            ))}
          </div>
          {r.status === "published" && (
            <form action={revert}>
              <input type="hidden" name="id" value={r.id} />
              <button className="ghost">Revert to this version</button>
            </form>
          )}
        </details>
      ))}
    </main>
  );
}
