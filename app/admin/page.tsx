import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/guard";

export const dynamic = "force-dynamic";

async function decide(fd: FormData) {
  "use server";
  const by = await requireAdmin();
  const ok = fd.get("verdict") === "approve";
  // One statement: only an open queue item can be decided, and its revision changes with it.
  await db.query(
    `WITH q AS (
       UPDATE review_queue SET state = $2, decided_by = $3, decided_at = now()
       WHERE id = $1 AND state = 'open' RETURNING revision_id
     )
     UPDATE revisions SET status = $4 WHERE id IN (SELECT revision_id FROM q)`,
    [Number(fd.get("id")), ok ? "approved" : "rejected", by, ok ? "published" : "rejected"]
  );
  revalidatePath("/admin");
}

async function close(fd: FormData) {
  "use server";
  await requireAdmin();
  await db.query(`UPDATE error_reports SET state = 'closed' WHERE id = $1`, [Number(fd.get("id"))]);
  revalidatePath("/admin");
}

export default async function Review() {
  const [queue, reports] = await Promise.all([
    db.query(
      `SELECT q.id, q.reason, r.lang, r.title, r.summary, r.body_md, r.confidence, r.author, r.note, a.slug, a.sensitive
       FROM review_queue q JOIN revisions r ON r.id = q.revision_id JOIN articles a ON a.id = r.article_id
       WHERE q.state = 'open' ORDER BY q.created_at`),
    db.query(
      `SELECT e.id, e.lang, e.message, a.slug FROM error_reports e LEFT JOIN articles a ON a.id = e.article_id
       WHERE e.state = 'open' ORDER BY e.created_at`),
  ]);
  return (
    <main className="wide">
      <h1>Review queue ({queue.rows.length})</h1>
      {queue.rows.length === 0 && <p>Nothing waiting. Low-confidence and sensitive edits appear here before they publish.</p>}
      {queue.rows.map((x) => (
        <section key={x.id}>
          <h2><a href={`/${x.lang}/wiki/${x.slug}`}>{x.title}</a> ({x.lang}) <a href={`/admin/history?slug=${x.slug}&lang=${x.lang}`}>History</a></h2>
          <p>
            {x.reason.replace(/_/g, " ")}, confidence {Math.round(Number(x.confidence) * 100)}%, by {x.author}
            {x.sensitive ? ", sensitive topic" : ""}{x.note ? `. ${x.note}` : ""}
          </p>
          <p dir="auto">{x.summary}</p>
          <details><summary>Full text</summary><pre dir="auto">{x.body_md}</pre></details>
          <form action={decide} className="inline">
            <input type="hidden" name="id" value={x.id} />
            <button name="verdict" value="approve">Approve</button>
            <button name="verdict" value="reject" className="ghost">Reject</button>
          </form>
        </section>
      ))}
      <h2>Reader reports ({reports.rows.length})</h2>
      {reports.rows.map((e) => (
        <form key={e.id} action={close} className="inline">
          <input type="hidden" name="id" value={e.id} />
          <span dir="auto">{e.message}</span>
          {e.slug && <a href={`/${e.lang}/wiki/${e.slug}`}>{e.slug}</a>}
          <button className="ghost">Close</button>
        </form>
      ))}
    </main>
  );
}
