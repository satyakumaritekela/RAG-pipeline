// Shared by the chunkers that follow the structure of the text.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const OUTPUT = "data/wiki/chunks";
export const SIZE = 130; // words, the same limit for every method, so the comparison is fair

type Section = { title: string; heading: string; url: string; text: string };
export type Chunk = Section & { id: string; parent?: string };

// From the biggest natural break to the smallest
const PARAGRAPH = { at: /\n/, joiner: "\n" };
// A full stop, then a capital letter. "U.S. Navy" and "John F. Kennedy" stay together.
const SENTENCE = { at: /(?:(?<=[a-z0-9)%"][.!?])|(?<=[.!?]["”)]))\s+(?=["“(]?[A-Z])/, joiner: " " };
const WORD = { at: /\s+/, joiner: " " }; // the last resort
const BREAKS = [PARAGRAPH, SENTENCE, WORD];

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

// Recursive: a piece that is still too long is split again at the next smaller break.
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

export const toSentences = (text: string) => text.split(PARAGRAPH.at).flatMap((line) => line.split(SENTENCE.at));

// The label says what "it" or "the rover" means, and is embedded together with the text.
export const labelOf = (section: Section) => `${section.title} > ${section.heading}`;

// A PDF section has its own url, with the page number. It replaces the url of the document.
export async function loadSections(file = "2-clean.json"): Promise<Section[]> {
  const articles: { title: string; url: string; sections: { heading: string; text: string; url?: string }[] }[] =
    JSON.parse(await readFile(`data/wiki/${file}`, "utf8"));
  return articles.flatMap(({ title, url, sections }) => sections.map((section) => ({ title, url, ...section })));
}

// Every chunk gets a fixed id, such as "structured/Apollo 11/4", so running again replaces it.
export function numbered(method: string) {
  const next = new Map<string, number>();
  return ({ title, heading, url }: Section, text: string, parent?: string): Chunk => {
    const i = next.get(title) ?? 0;
    next.set(title, i + 1);
    return { id: `${method}/${title}/${i}`, title, heading, url, text, ...(parent && { parent }) };
  };
}

export async function save(name: string, chunks: Chunk[]): Promise<void> {
  await mkdir(OUTPUT, { recursive: true });
  await writeFile(`${OUTPUT}/${name}.json`, JSON.stringify(chunks, null, 2) + "\n");
  console.log(`${name}: ${chunks.length} chunks`);
}
