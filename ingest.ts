import { createHash } from "crypto";
import { db } from "../lib/db";
import type { RawDoc } from "./collectors";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

// Strip HTML/JATS tags and entities, collapse whitespace.
const clean = (s: string) =>
  s.replace(/<[^>]*>/g, " ").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e: string) => ENTITIES[e]).replace(/\s+/g, " ").trim();

// Two-language start: Arabic by script share, English by common words. Anything else stays null and is skipped later.
function detectLang(s: string): string | null {
  const letters = s.match(/\p{L}/gu)?.length ?? 0;
  if (letters < 40) return null;
  if ((s.match(/\p{Script=Arabic}/gu)?.length ?? 0) / letters > 0.5) return "ar";
  return (s.match(/\b(the|and|of|in|to|is|for|with)\b/gi)?.length ?? 0) >= 4 ? "en" : null;
}

// clean -> deduplicate (hash of normalized text) -> detect language -> store with source URL, date and license.
export async function ingest(src: { id: number; license: string | null }, docs: RawDoc[]) {
  let stored = 0, skipped = 0;
  for (const d of docs) {
    const text = clean(d.text).slice(0, 4000);
    if (text.length < 80 || !d.url) { skipped++; continue; } // too little to extract facts from
    const hash = createHash("sha256").update(text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")).digest("hex");
    const r = await db.query(
      `INSERT INTO documents (source_id, url, lang, title, content_hash, license, excerpt)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (content_hash) DO NOTHING`,
      [src.id, d.url, detectLang(text), clean(d.title).slice(0, 300), hash, src.license, text]
    );
    r.rowCount ? stored++ : skipped++;
  }
  return { fetched: docs.length, stored, skipped };
}
