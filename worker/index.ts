import { Worker } from "bullmq";
import { db } from "../lib/db";
import { fetchFeed } from "./collectors";
import { ingest } from "./ingest";
import { collectQueue, connection, enqueueAll } from "./queue";

async function main() {
  if (process.argv[2] === "enqueue") {
    console.log(`queued ${await enqueueAll()} feeds`);
    await collectQueue.close();
    await connection.quit();
    await db.end();
    return;
  }
  // limiter: one job per 3 s across the queue, which also satisfies arXiv's request spacing.
  const worker = new Worker("collect", async (job) => {
    const { rows: [s] } = await db.query(`SELECT * FROM sources WHERE id = $1`, [job.data.sourceId]);
    if (!s || s.blocked) return { skipped: "source blocked or removed" };
    return ingest(s, await fetchFeed(s.adapter, job.data.feed));
  }, { connection, concurrency: 1, limiter: { max: 1, duration: 3000 } });
  worker.on("completed", (j, r) => console.log(j.data.feed, JSON.stringify(r)));
  worker.on("failed", (j, e) => console.error(j?.data.feed, e.message));
  console.log("collect worker running");
}

main();
