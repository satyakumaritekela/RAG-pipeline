// Step 3a: Fixed-size chunks. Cut every article after a set number of words, ignoring its structure.
// This is the baseline that the smarter methods have to beat.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const INPUT = "data/wiki/2-clean.json";
const OUTPUT = "data/wiki/chunks";

// The embedding model reads 256 tokens (pieces of words) and ignores the rest. 130 words stay under that
// for almost all of this text.
const SIZE = 130;
const METHODS = [
  { name: "fixed", overlap: 0 },
  { name: "sliding", overlap: 30 }, // same size, but each chunk repeats the last 30 words of the one before
];

type Article = { title: string; url: string; sections: { heading: string; text: string }[] };

export function chunk(words: string[], size: number, overlap: number): string[] {
  if (overlap >= size) throw new Error("overlap must be smaller than size"); // or the loop never ends
  const chunks: string[] = [];
  for (let start = 0; start < words.length; start += size - overlap) {
    chunks.push(words.slice(start, start + size).join(" "));
    if (start + size >= words.length) break; // the last words are in; don't add a tiny repeat
  }
  return chunks;
}

const articles: Article[] = JSON.parse(await readFile(INPUT, "utf8"));
await mkdir(OUTPUT, { recursive: true });

for (const { name, overlap } of METHODS) {
  const chunks = articles.flatMap(({ title, url, sections }) => {
    const words = sections.map((section) => section.text).join("\n").split(/\s+/);
    return chunk(words, SIZE, overlap).map((text, i) => ({ id: `${name}/${title}/${i}`, title, url, text }));
  });
  await writeFile(`${OUTPUT}/${name}.json`, JSON.stringify(chunks, null, 2) + "\n");
  console.log(`${name}: ${chunks.length} chunks of up to ${SIZE} words, overlap ${overlap}`);
}
