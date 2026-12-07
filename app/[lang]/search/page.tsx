import Link from "next/link";
import { notFound } from "next/navigation";
import { isLang } from "@/lib/i18n";
import { search } from "@/lib/search";

export const dynamic = "force-dynamic";

export default async function Results({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string }> }) {
  const { lang } = await params;
  const { q = "" } = await searchParams;
  if (!isLang(lang)) notFound();
  const hits = await search(q, lang);
  return (
    <main>
      <h1>{q}</h1>
      {hits.map((h) => (
        <p key={h.slug}><Link href={`/${lang}/wiki/${h.slug}`}><b>{h.title}</b></Link><br />{h.summary}</p>
      ))}
    </main>
  );
}
