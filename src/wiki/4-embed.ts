// Step 4: Embed. Turn every chunk into a vector and save it next to the chunk's id.
//   npm run wiki:embed                        the chosen method and model
//   npm run wiki:embed -- semantic arctic     another method or model, or "all" methods
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { Chunk } from "./chunking.js";
import { embed, modelFrom } from "./embedding.js";

const METHODS = ["fixed", "sliding", "structured", "parent-child", "semantic"];

const [method = "parent-child", modelName] = process.argv.slice(2);
if (method !== "all" && !METHODS.includes(method)) throw new Error(`Unknown method "${method}".`);
const model = modelFrom(modelName);
const folder = `data/wiki/embeddings/${model}`;
await mkdir(folder, { recursive: true });

for (const name of method === "all" ? METHODS : [method]) {
  const chunks: Chunk[] = JSON.parse(await readFile(`data/wiki/chunks/${name}.json`, "utf8"));
  const vectors = await embed(chunks.map((chunk) => chunk.text), model);
  // Six decimals are plenty for searching and make the file much smaller
  const rows = chunks.map(({ id }, i) => ({ id, vector: vectors[i].map((value) => Number(value.toFixed(6))) }));
  await writeFile(`${folder}/${name}.json`, `[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]\n`);
  console.log(`${name}: ${rows.length} vectors of ${vectors[0].length} numbers, model ${model}`);
}
