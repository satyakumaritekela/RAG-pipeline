import { readFile } from "node:fs/promises";
import { pipeline } from "@huggingface/transformers";
import { QdrantClient } from "@qdrant/js-client-rest";

const COLLECTION = "documents";
const MODEL = "Xenova/all-MiniLM-L6-v2";
const VECTOR_SIZE = 384; // numbers per vector, fixed by the model

// 1. Connect
const url = process.env.QDRANT_URL;
if (!url) {
  throw new Error("QDRANT_URL is missing. Copy .env.example to .env first.");
}
// The client assumes port 6333 when the URL has none; Qdrant Cloud also answers on 443.
const { port, protocol } = new URL(url);
const client = new QdrantClient({
  url,
  port: Number(port) || (protocol === "https:" ? 443 : 6333),
  apiKey: process.env.QDRANT_API_KEY || undefined,
});

// 2. Create the collection, only if it is not there yet
const { exists } = await client.collectionExists(COLLECTION);
if (!exists) {
  await client.createCollection(COLLECTION, {
    vectors: { size: VECTOR_SIZE, distance: "Cosine" },
  });
}

// 3. Load the documents (each one is short, so no chunking yet)
const file = new URL("../data/sample-documents.json", import.meta.url);
const documents: { id: number; text: string }[] = JSON.parse(
  await readFile(file, "utf8"),
);

// 4. Embed: turn each text into 384 numbers
const embed = await pipeline("feature-extraction", MODEL, { dtype: "fp32" });
const output = await embed(
  documents.map((doc) => doc.text),
  { pooling: "mean", normalize: true },
);
const vectors: number[][] = output.tolist();

// 5. Store. "Upsert" replaces points with the same id, so re-running adds no duplicates.
await client.upsert(COLLECTION, {
  wait: true,
  points: documents.map((doc, i) => ({
    id: doc.id,
    vector: vectors[i]!,
    payload: { text: doc.text },
  })),
});

const { count } = await client.count(COLLECTION);
console.log(`Stored ${documents.length} documents. "${COLLECTION}" now has ${count} points.`);
