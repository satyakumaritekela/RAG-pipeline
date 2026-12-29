// Step 3b: Structured (recursive) chunks. Keep a section whole if it fits. If not, split it into
// paragraphs, then sentences, then words, and only go to the next one for a piece that is still too long.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const INPUT = "data/wiki/2-clean.json";
const OUTPUT = "data/wiki/chunks";
const SIZE = 130; // words, the same as the fixed-size chunks, so the comparison is fair

// From the biggest natural break to the smallest
const BREAKS = [
  { at: /\n/, joiner: "\n" }, // paragraph
  // Sentence: a full stop, then a capital letter. "U.S. Navy" and "John F. Kennedy" stay together.
  { at: /(?:(?<=[a-z0-9)%"][.!?])|(?<=[.!?]["”)]))\s+(?=["“(]?[A-Z])/, joiner: " " },
  { at: /\s+/, joiner: " " }, // word: the last resort
];

type Article = { title: string; url: string; sections: { heading: string; text: string }[] };

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

export function split(text: string, size: number, level = 0): string[] {
  if (countWords(text) <= size || level === BREAKS.length) return [text];

  const { at, joiner } = BREAKS[level];
  const pieces = text.split(at).flatMap((piece) => split(piece, size, level + 1));

  // Join neighbours again while they fit, or every sentence would become its own chunk
  const chunks: string[] = [];
  for (const piece of pieces) {
    const last = chunks.at(-1);
    if (last !== undefined && countWords(last) + countWords(piece) <= size) {
      chunks[chunks.length - 1] = last + joiner + piece;
    } else {
      chunks.push(piece);
    }
  }
  return chunks;
}

const articles: Article[] = JSON.parse(await readFile(INPUT, "utf8"));

const chunks = articles.flatMap(({ title, url, sections }) =>
  sections
    .flatMap(({ heading, text }) => {
      // The label says what "it" or "the rover" means, and is embedded together with the text
      const label = `${title} > ${heading}`;
      return split(text, SIZE - countWords(label)).map((body) => ({ heading, text: `${label}\n${body}` }));
    })
    .map(({ heading, text }, i) => ({ id: `structured/${title}/${i}`, title, heading, url, text })),
);

await mkdir(OUTPUT, { recursive: true });
await writeFile(`${OUTPUT}/structured.json`, JSON.stringify(chunks, null, 2) + "\n");
console.log(`structured: ${chunks.length} chunks of up to ${SIZE} words`);
