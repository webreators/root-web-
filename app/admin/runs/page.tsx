import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

type Stage = { stage: string; ok: boolean; count?: number; ms?: number; error?: string };

export default async function Runs() {
  const { rows } = await db.query(`SELECT * FROM pipeline_runs ORDER BY started_at DESC LIMIT 30`);
  return (
    <main className="wide">
      <h1>Nightly runs</h1>
      {rows.length === 0 && <p>No runs yet. The 12:00 AM job will log each stage here.</p>}
      {rows.map((r) => (
        <details key={r.id}>
          <summary>{new Date(r.started_at).toISOString().slice(0, 16).replace("T", " ")} UTC, {r.status}</summary>
          <table>
            <thead><tr><th>Stage</th><th>Result</th><th>Items</th><th>Time</th></tr></thead>
            <tbody>
              {(r.stages as Stage[]).map((s) => (
                <tr key={s.stage}>
                  <td>{s.stage}</td>
                  <td>{s.ok ? "ok" : `failed: ${s.error ?? "unknown error"}`}</td>
                  <td>{s.count ?? "-"}</td>
                  <td>{s.ms != null ? `${s.ms} ms` : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.log && <pre>{r.log}</pre>}
        </details>
      ))}
    </main>
  );
}
