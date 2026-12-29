// Compare the chunking methods: ask every test question and see how high a correct chunk is ranked.
//   npm run wiki:embed -- all minilm && npm run wiki:evaluate -- minilm
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { countWords, type Chunk } from "./chunking.js";
import { dot, embedQuestions, modelFrom } from "./embedding.js";

const TOP = 5;
const read = async (path: string) => JSON.parse(await readFile(`data/wiki/${path}`, "utf8"));

const model = modelFrom(process.argv[2]);
const tests: { question: string; evidence: string[] }[] = await read("questions.json");
const questions = await embedQuestions(tests.map((test) => test.question), model);
const parents = new Map<string, string>((await read("chunks/parents.json")).map((p: Chunk) => [p.id, p.text]));

const table: Record<string, object> = {};
for (const method of ["fixed", "sliding", "structured", "parent-child", "semantic"]) {
  if (!existsSync(`data/wiki/embeddings/${model}/${method}.json`)) continue;
  const chunks: Chunk[] = await read(`chunks/${method}.json`);
  const vectors: { id: string; vector: number[] }[] = await read(`embeddings/${model}/${method}.json`);
  if (vectors.some(({ id }, i) => id !== chunks[i]?.id) || vectors.length !== chunks.length) {
    throw new Error(`The ${method} chunks have changed. Embed them again.`);
  }
  let words = 0;
  const ranks = tests.map(({ evidence }, q) => {
    const sorted = vectors
      .map(({ vector }, i) => ({ chunk: chunks[i], score: dot(questions[q], vector) }))
      .sort((a, b) => b.score - a.score);
    // What the LLM would read, best first. Several children can share a parent: count it once.
    const texts = [...new Set(sorted.map(({ chunk }) => (chunk.parent ? parents.get(chunk.parent)! : chunk.text)))];
    words += texts.slice(0, TOP).reduce((total, text) => total + countWords(text), 0);
    return texts.findIndex((text) => evidence.some((quote) => text.includes(quote))) + 1; // 0: never found
  });
  table[method] = {
    chunks: chunks.length,
    first: ranks.filter((rank) => rank === 1).length,
    [`top ${TOP}`]: ranks.filter((rank) => rank >= 1 && rank <= TOP).length,
    // Mean reciprocal rank: 1 for first place, 1/2 for second, 1/3 for third... 1.00 is perfect
    MRR: (ranks.reduce((sum, rank) => sum + (rank ? 1 / rank : 0), 0) / ranks.length).toFixed(2),
    "words for the LLM": Math.round(words / tests.length),
    ranks: ranks.join(" "),
  };
}
console.log(`${tests.length} questions, model ${model}`);
console.table(table);
