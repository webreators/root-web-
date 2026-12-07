import { db } from "../lib/db";
import { draftAll } from "./draft";
import { factCheck } from "./factcheck";

async function main() {
  console.log("fact-check", await factCheck());
  console.log("draft", await draftAll());
  await db.end();
}

main();
