import { Queue } from "bullmq";
import IORedis from "ioredis";
import { db } from "../lib/db";

export const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
export const collectQueue = new Queue("collect", { connection });

// One job per (source, feed). Blocked sources are skipped here and checked again when the job runs.
export async function enqueueAll() {
  const { rows } = await db.query(`SELECT id, config FROM sources WHERE adapter IS NOT NULL AND NOT blocked`);
  let n = 0;
  for (const s of rows) {
    for (const feed of s.config.feeds ?? []) {
      await collectQueue.add("feed", { sourceId: s.id, feed }, {
        attempts: 3, backoff: { type: "exponential", delay: 10_000 }, removeOnComplete: 200, removeOnFail: 500,
      });
      n++;
    }
  }
  return n;
}
