// Step 5: Store. Save every child vector in Qdrant with its grounding information: the text the answer
// must be based on, and where that text came from.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { connect } from "../connection.js";
import type { Chunk } from "./chunking.js";
import { DEFAULT_MODEL } from "./embedding.js";

const COLLECTION = "wiki";
const BATCH_SIZE = 128;

const read = async (path: string) => JSON.parse(await readFile(`data/wiki/${path}`, "utf8"));

// Wikipedia and the PDF go into one collection, so one search covers both
const readBoth = async (folder: string, name: string) => [
  ...(await read(`${folder}/${name}.json`)),
  ...(await read(`${folder}/pdf-${name}.json`)),
];
const chunks: Chunk[] = await readBoth("chunks", "parent-child");
const rows: { id: string; vector: number[] }[] = await readBoth(`embeddings/${DEFAULT_MODEL}`, "parent-child");
if (rows.length !== chunks.length || rows.some(({ id }, i) => id !== chunks[i].id)) {
  throw new Error("The chunks have changed. Run step 4 again first.");
}
const parents = new Map<string, string>((await readBoth("chunks", "parents")).map((p: Chunk) => [p.id, p.text]));
const revisions = new Map<string, number>(
  (await read("2-clean.json")).map((article: { title: string; revision: number }) => [article.title, article.revision]),
);

// Qdrant ids must be numbers or UUIDs. This turns a chunk id into a UUID (version 5): the same chunk always
// gets the same one, so running again replaces its point instead of adding a copy.
const URL_NAMESPACE = Buffer.from("6ba7b8119dad11d180b400c04fd430c8", "hex");
function toUuid(id: string): string {
  const bytes = createHash("sha1").update(URL_NAMESPACE).update(id).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return bytes.toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

const points = chunks.map((chunk, i) => ({
  id: toUuid(chunk.id),
  vector: rows[i].vector,
  payload: {
    title: chunk.title,
    heading: chunk.heading,
    // The exact source: the PDF's page, or the version of the article that was used, because articles change
    url: revisions.has(chunk.title) ? `${chunk.url}?oldid=${revisions.get(chunk.title)}` : chunk.url,
    text: chunk.text, // the small piece that was searched
    parentId: chunk.parent!,
    parentText: parents.get(chunk.parent!)!, // the bigger piece the LLM will read
  },
}));

// Create the collection only if it doesn't exist yet
const client = connect();
const { exists } = await client.collectionExists(COLLECTION);
if (!exists) {
  await client.createCollection(COLLECTION, { vectors: { size: rows[0].vector.length, distance: "Cosine" } });
}
console.log(`Collection "${COLLECTION}" ${exists ? "already exists" : "created"}.`);
// Step 6 groups the results by parent. Qdrant needs an index on that field, like a database column.
await client.createPayloadIndex(COLLECTION, { field_name: "parentId", field_schema: "keyword", wait: true });

for (let start = 0; start < points.length; start += BATCH_SIZE) {
  await client.upsert(COLLECTION, { wait: true, points: points.slice(start, start + BATCH_SIZE) });
}

// If the chunks changed since last time, remove the points that no longer belong to any chunk
await client.delete(COLLECTION, {
  wait: true,
  filter: { must_not: [{ has_id: points.map((point) => point.id) }] },
});

const { count } = await client.count(COLLECTION);
console.log(`Stored ${points.length} chunks. "${COLLECTION}" now has ${count} points.`);
