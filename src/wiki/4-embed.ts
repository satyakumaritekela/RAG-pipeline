// Step 4: Embed. Turn every chunk into a vector and save it next to the chunk's id.
//   npm run wiki:embed                        the chosen method and model, for both sources
//   npm run wiki:embed -- semantic arctic     another method or model, or "all" methods
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { Chunk } from "./chunking.js";
import { embed, modelFrom } from "./embedding.js";

const METHODS = ["fixed", "sliding", "structured", "parent-child", "semantic"];
const CHOSEN = ["parent-child", "pdf-parent-child"];

const [method = "chosen", modelName] = process.argv.slice(2);
const names = method === "all" ? METHODS : method === "chosen" ? CHOSEN : METHODS.filter((name) => name === method);
if (names.length === 0) throw new Error(`Unknown method "${method}".`);
const model = modelFrom(modelName);
const folder = `data/wiki/embeddings/${model}`;
await mkdir(folder, { recursive: true });

for (const name of names) {
  const chunks: Chunk[] = JSON.parse(await readFile(`data/wiki/chunks/${name}.json`, "utf8"));
  const vectors = await embed(chunks.map((chunk) => chunk.text), model);
  // Six decimals are plenty for searching and make the file much smaller
  const rows = chunks.map(({ id }, i) => ({ id, vector: vectors[i].map((value) => Number(value.toFixed(6))) }));
  await writeFile(`${folder}/${name}.json`, `[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]\n`);
  console.log(`${name}: ${rows.length} vectors of ${vectors[0].length} numbers, model ${model}`);
}
