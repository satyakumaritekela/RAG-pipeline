import { pipeline } from "@huggingface/transformers";
import { connect } from "./connection.js";

const COLLECTION = "quotes";
const MODEL = "Xenova/all-MiniLM-L6-v2"; // must be the same model as in quotes-indexing.ts

const question = process.argv.slice(2).join(" ").trim();
if (!question) {
  throw new Error('Add a question: npm run quotes:retrieve -- "How do I deal with failure?"');
}

const embed = await pipeline("feature-extraction", MODEL, { dtype: "fp32" });
const output = await embed([question], { pooling: "mean", normalize: true });
const [questionVector]: number[][] = output.tolist();

const { points } = await connect().query(COLLECTION, {
  query: questionVector!,
  limit: 3,
  with_payload: true,
});

console.log(`Question: ${question}`);
for (const { score, payload } of points) {
  console.log(`${score.toFixed(3)}  ${payload?.text} (${payload?.author})`);
}
