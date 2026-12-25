import { pipeline } from "@huggingface/transformers";
import { connect } from "./connection.js";

// English quotes from Goodreads, collected by Abirate (CC BY 4.0). Pinned to one version.
const DATASET =
  "https://huggingface.co/datasets/Abirate/english_quotes/resolve/7b544c4920a8be268b48b403c188acf0a462051b/quotes.jsonl";
const COLLECTION = "quotes";
const MODEL = "Xenova/all-MiniLM-L6-v2";
const VECTOR_SIZE = 384;
const BATCH_SIZE = 64;

type Quote = { text: string; author: string; tags: string[] };

// Some rows were saved with the wrong encoding: "Donâ€™t" should be "Don’t".
// Turn each broken character group back into its original bytes, then read them as UTF-8.
const cp1252 = new TextDecoder("windows-1252");
const byteOf = new Map<string, number>();
for (let byte = 0x80; byte <= 0xff; byte++) {
  byteOf.set(cp1252.decode(Uint8Array.of(byte)), byte);
}
const tail = `[${[...byteOf].filter(([, byte]) => byte < 0xc0).map(([char]) => char).join("")}]`;
const broken = new RegExp(`[Â-ß]${tail}|[à-ï]${tail}{2}|[ð-ô]${tail}{3}`, "g");

function repair(text: string): string {
  return text.replaceAll("â€\ufffd", "”").replace(broken, (group) => {
    const bytes = Uint8Array.from([...group].map((char) => byteOf.get(char)!));
    const fixed = new TextDecoder().decode(bytes);
    return fixed.includes("\ufffd") ? group : fixed;
  });
}

// 1. Load
const response = await fetch(DATASET);
if (!response.ok) throw new Error(`Download failed: ${response.status}`);
const rows: { quote: string; author: string; tags: string[] }[] = (await response.text())
  .split("\n")
  .filter((line) => line.trim())
  .map((line) => JSON.parse(line));

// 2. Clean: tidy spaces, remove outer quote marks and trailing commas, repair broken characters,
//    then drop duplicates and anything empty or beyond repair
const seen = new Set<string>();
const quotes: Quote[] = [];
for (const row of rows) {
  const text = repair(row.quote.replace(/\s+/g, " ").trim().replace(/^“|”$/g, "")).trim();
  const author = repair(row.author.replace(/\s+/g, " ").trim().replace(/,$/, ""));
  const key = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  if (!key || seen.has(key) || (text + author).includes("\ufffd")) continue;
  seen.add(key);
  quotes.push({ text, author, tags: row.tags });
}
console.log(`Loaded ${rows.length} quotes, kept ${quotes.length} after cleaning.`);

// 3. Chunk: not needed, because one quote is already one short, complete idea

// 4. Create the collection
const client = connect();
const { exists } = await client.collectionExists(COLLECTION);
if (!exists) {
  await client.createCollection(COLLECTION, {
    vectors: { size: VECTOR_SIZE, distance: "Cosine" },
  });
}

// 5. Embed and store, one batch at a time
const embed = await pipeline("feature-extraction", MODEL, { dtype: "fp32" });
for (let start = 0; start < quotes.length; start += BATCH_SIZE) {
  const batch = quotes.slice(start, start + BATCH_SIZE);
  const output = await embed(
    batch.map((quote) => quote.text),
    { pooling: "mean", normalize: true },
  );
  const vectors: number[][] = output.tolist();
  await client.upsert(COLLECTION, {
    wait: true,
    points: batch.map((quote, i) => ({
      id: start + i + 1,
      vector: vectors[i]!,
      payload: quote,
    })),
  });
}

const { count } = await client.count(COLLECTION);
console.log(`"${COLLECTION}" now has ${count} points.`);
