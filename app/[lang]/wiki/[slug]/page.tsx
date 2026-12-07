import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isLang, t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type Ref = { n: number; title: string; url: string; publisher?: string };
const slugify = (h: string) => h.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

// Body is plain text with "## " headings and [n] citations; React escapes everything, so no HTML injection.
function Cited({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[\d+\])/).map((p, i) =>
        /^\[\d+\]$/.test(p) ? <sup key={i}><a href={`#ref-${p.slice(1, -1)}`}>{p}</a></sup> : p
      )}
    </>
  );
}

export default async function Article({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const { rows: [r] } = await db.query(
    `SELECT r.*, a.id AS aid FROM current_revisions r JOIN articles a ON a.id = r.article_id
     WHERE a.slug = $1 AND r.lang = $2`, [slug, lang]);
  if (!r) notFound();
  const aid: number = r.aid;
  const [disputed, related] = await Promise.all([
    db.query(
      `SELECT f.statement, array_remove(array_agg(e.claim_text) FILTER (WHERE e.stance = 'contradicts'), NULL) AS counter
       FROM facts f LEFT JOIN fact_evidence e ON e.fact_id = f.id
       WHERE f.article_id = $1 AND f.lang = $2 AND f.status = 'disputed' GROUP BY f.id`, [aid, lang]),
    db.query(
      `SELECT a.slug, c.title FROM article_links l JOIN articles a ON a.id = l.to_id
       JOIN current_revisions c ON c.article_id = a.id AND c.lang = $2 WHERE l.from_id = $1 LIMIT 6`, [aid, lang]),
  ]);
  const s = t[lang];
  const pct = Math.round(Number(r.confidence) * 100);
  const blocks: string[] = r.body_md.split(/\n{2,}/);
  const heads = blocks.filter((b) => b.startsWith("## ")).map((b) => b.slice(3));

  async function report(fd: FormData) {
    "use server";
    const message = String(fd.get("message") ?? "").trim().slice(0, 1000);
    if (message) await db.query(`INSERT INTO error_reports (article_id, lang, message) VALUES ($1, $2, $3)`, [aid, lang, message]);
  }

  return (
    <article>
      <h1>{r.title}</h1>
      <p className="conf">{s.confidence}<span className="bar"><i style={{ inlineSize: `${pct}%` }} /></span>{pct}%</p>
      <aside className="infobox">
        <dl>{Object.entries(r.infobox).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>
      </aside>
      <p><b>{r.summary}</b></p>
      {heads.length > 0 && (
        <nav className="toc"><b>{s.contents}</b>
          <ol>{heads.map((h) => <li key={h}><a href={`#${slugify(h)}`}>{h}</a></li>)}</ol>
        </nav>
      )}
      {blocks.map((b, i) => b.startsWith("## ")
        ? <h2 key={i} id={slugify(b.slice(3))}>{b.slice(3)}</h2>
        : <p key={i}><Cited text={b} /></p>)}
      {disputed.rows.length > 0 && (
        <section className="disputed"><b>{s.disputed}</b>
          <ul>{disputed.rows.map((d, i) => <li key={i}>{d.statement}{d.counter?.length ? <><br />{s.otherSources}: {d.counter.join("; ")}</> : null}</li>)}</ul>
        </section>
      )}
      <h2>{s.refs}</h2>
      <ol>{(r.refs as Ref[]).map((x) => (
        <li key={x.n} id={`ref-${x.n}`}><a href={x.url} rel="nofollow noopener">{x.title}</a>{x.publisher ? ` — ${x.publisher}` : ""}</li>
      ))}</ol>
      {related.rows.length > 0 && (
        <>
          <h2>{s.related}</h2>
          <ul>{related.rows.map((x) => <li key={x.slug}><a href={`/${lang}/wiki/${x.slug}`}>{x.title}</a></li>)}</ul>
        </>
      )}
      <details>
        <summary>{s.report}</summary>
        <form action={report}><textarea name="message" required maxLength={1000} rows={3} /><button>{s.send}</button></form>
      </details>
    </article>
  );
}
