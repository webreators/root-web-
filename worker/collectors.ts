// One adapter per open API. Each returns raw items; cleaning, dedup and storage happen in ingest.ts.
export type RawDoc = { url: string; title: string; text: string };

const email = process.env.CONTACT_EMAIL ?? "";
const UA = `RootWeb/0.1 (mailto:${email || "unset@example.org"})`; // polite-pool identification
const mailto = encodeURIComponent(email);
const day = (ago: number) => new Date(Date.now() - ago * 864e5).toISOString().slice(0, 10);

async function get(url: string) {
  const r = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`);
  return r;
}

const tag = (s: string, t: string) => s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? "";

async function arxiv(cat: string): Promise<RawDoc[]> {
  const xml = await (await get(
    `https://export.arxiv.org/api/query?search_query=cat:${encodeURIComponent(cat)}&sortBy=submittedDate&sortOrder=descending&max_results=25`
  )).text();
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => ({
    url: tag(m[1], "id").trim().replace(/v\d+$/, ""),
    title: tag(m[1], "title"),
    text: tag(m[1], "summary"),
  }));
}

// OpenAlex ships abstracts as an inverted index (word -> positions); rebuild the word order.
function unindex(ix: Record<string, number[]> | null): string {
  const words: string[] = [];
  for (const [w, pos] of Object.entries(ix ?? {})) for (const p of pos) words[p] = w;
  return words.join(" ");
}

async function openalex(q: string): Promise<RawDoc[]> {
  const { results } = await (await get(
    `https://api.openalex.org/works?search=${encodeURIComponent(q)}&filter=from_publication_date:${day(7)},has_abstract:true` +
    `&sort=publication_date:desc&per-page=25&select=id,doi,title,abstract_inverted_index&mailto=${mailto}`
  )).json();
  return results.map((w: any) => ({ url: w.doi ?? w.id, title: w.title ?? "", text: unindex(w.abstract_inverted_index) }));
}

async function crossref(q: string): Promise<RawDoc[]> {
  const { message } = await (await get(
    `https://api.crossref.org/works?query=${encodeURIComponent(q)}&filter=from-index-date:${day(2)},has-abstract:true` +
    `&rows=25&select=DOI,title,abstract,URL&mailto=${mailto}`
  )).json();
  return message.items.map((i: any) => ({ url: i.URL ?? `https://doi.org/${i.DOI}`, title: i.title?.[0] ?? "", text: i.abstract ?? "" }));
}

const ADAPTERS: Record<string, (feed: string) => Promise<RawDoc[]>> = { arxiv, openalex, crossref };

export function fetchFeed(adapter: string, feed: string) {
  const run = ADAPTERS[adapter];
  if (!run) throw new Error(`No adapter named ${adapter}`);
  return run(feed);
}
