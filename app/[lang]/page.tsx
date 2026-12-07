import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isLang, t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const s = t[lang];
  const [feat, recent] = await Promise.all([
    db.query(
      `SELECT a.slug, r.title, r.summary FROM articles a
       JOIN current_revisions r ON r.article_id = a.id AND r.lang = $1
       WHERE a.featured_on <= CURRENT_DATE ORDER BY a.featured_on DESC LIMIT 1`, [lang]),
    db.query(
      `SELECT a.slug, r.title FROM current_revisions r JOIN articles a ON a.id = r.article_id
       WHERE r.lang = $1 AND r.created_at > now() - interval '24 hours'
       ORDER BY r.created_at DESC LIMIT 10`, [lang]),
  ]);
  const f = feat.rows[0];
  return (
    <main>
      {f && (
        <section>
          <h2>{s.featured}</h2>
          <h3><Link href={`/${lang}/wiki/${f.slug}`}>{f.title}</Link></h3>
          <p>{f.summary}</p>
        </section>
      )}
      <section>
        <h2>{s.updates}</h2>
        {recent.rows.length ? (
          <ul>{recent.rows.map((r) => <li key={r.slug}><Link href={`/${lang}/wiki/${r.slug}`}>{r.title}</Link></li>)}</ul>
        ) : <p>{s.none}</p>}
      </section>
    </main>
  );
}
