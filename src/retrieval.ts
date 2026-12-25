import { pipeline } from "@huggingface/transformers";
import { QdrantClient } from "@qdrant/js-client-rest";

const COLLECTION = "documents";
const MODEL = "Xenova/all-MiniLM-L6-v2"; // must be the same model as in indexing.ts
const TOP_K = 3; // how many matches to return

// 1. Read the question from the command line
const question = process.argv.slice(2).join(" ").trim();
if (!question) {
  throw new Error('Add a question: npm run retrieve -- "How do I take time off work?"');
}

// 2. Connect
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

// 3. Embed the question into 384 numbers
const embed = await pipeline("feature-extraction", MODEL, { dtype: "fp32" });
const output = await embed([question], { pooling: "mean", normalize: true });
const [questionVector]: number[][] = output.tolist();

// 4. Search for the closest stored vectors
const { points } = await client.query(COLLECTION, {
  query: questionVector!,
  limit: TOP_K,
  with_payload: true,
});

console.log(`Question: ${question}`);
for (const point of points) {
  console.log(`${point.score.toFixed(3)}  ${point.payload?.text}`);
}
