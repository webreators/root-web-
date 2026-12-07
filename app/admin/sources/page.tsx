import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/guard";

export const dynamic = "force-dynamic";

const KINDS = ["open_api", "news", "gov", "web", "dataset", "social"];
const TIERS = ["Official or peer-reviewed", "Major news", "Blogs", "Forums and social"];
const tierOptions = TIERS.map((t, i) => <option key={i} value={i + 1}>{`${i + 1}. ${t}`}</option>);
const clamp = (v: FormDataEntryValue | null, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number(v) || lo));
const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function add(fd: FormData) {
  "use server";
  await requireAdmin();
  const name = text(fd, "name"), kind = text(fd, "kind");
  let url: URL;
  try { url = new URL(text(fd, "base_url")); } catch { return; }
  if (!name || !KINDS.includes(kind) || !/^https?:$/.test(url.protocol)) return;
  await db.query(
    `INSERT INTO sources (name, kind, base_url, tier, reliability, license) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (base_url) DO NOTHING`,
    [name, kind, url.origin + url.pathname.replace(/\/$/, ""), Math.round(clamp(fd.get("tier"), 1, 4)), clamp(fd.get("reliability"), 0, 1), text(fd, "license") || null]
  );
  revalidatePath("/admin/sources");
}

async function rank(fd: FormData) {
  "use server";
  await requireAdmin();
  await db.query(`UPDATE sources SET tier = $2, reliability = $3 WHERE id = $1`,
    [Number(fd.get("id")), Math.round(clamp(fd.get("tier"), 1, 4)), clamp(fd.get("reliability"), 0, 1)]);
  revalidatePath("/admin/sources");
}

async function toggle(fd: FormData) {
  "use server";
  await requireAdmin();
  await db.query(`UPDATE sources SET blocked = NOT blocked WHERE id = $1`, [Number(fd.get("id"))]);
  revalidatePath("/admin/sources");
}

export default async function Sources() {
  const { rows } = await db.query(`SELECT * FROM sources ORDER BY blocked, kind = 'social', tier, reliability DESC, name`);
  return (
    <main className="wide">
      <h1>Sources ({rows.length})</h1>
      <form action={add} className="inline">
        <input name="name" placeholder="Name" required />
        <input name="base_url" placeholder="https://example.org" required />
        <select name="kind" aria-label="Kind">{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
        <select name="tier" defaultValue="3" aria-label="Tier">{tierOptions}</select>
        <input name="reliability" type="number" step="0.05" min="0" max="1" defaultValue="0.5" aria-label="Reliability" />
        <input name="license" placeholder="License" />
        <button>Add source</button>
      </form>
      <table>
        <thead><tr><th>Source</th><th>Kind</th><th>Tier and reliability</th><th>Status</th></tr></thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <td><a href={s.base_url}>{s.name}</a>{s.license ? <><br />{s.license}</> : null}</td>
              <td>{s.kind}</td>
              <td>
                <form action={rank} className="inline">
                  <input type="hidden" name="id" value={s.id} />
                  <select name="tier" defaultValue={s.tier} aria-label="Tier">{tierOptions}</select>
                  <input name="reliability" type="number" step="0.05" min="0" max="1" defaultValue={s.reliability} aria-label="Reliability" />
                  <button>Save</button>
                </form>
              </td>
              <td>
                <form action={toggle} className="inline">
                  <input type="hidden" name="id" value={s.id} />
                  <span>{s.blocked ? "Blocked" : "Active"}</span>
                  <button className="ghost">{s.blocked ? "Unblock" : "Block"}</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
