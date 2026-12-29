// Step 2: Clean. Split each article into sections and remove what can't help answer a question.
// Each section keeps its full heading, such as "Mission > Launch", because step 3 needs it.
import { readFile, writeFile } from "node:fs/promises";

const INPUT = "data/wiki/1-raw.json";
const OUTPUT = "data/wiki/2-clean.json";

// These hold links and book lists, not facts. Everything inside them goes too.
const SKIP = new Set(["See also", "References", "External links", "Further reading", "Notes", "Sources"]);

type Raw = { title: string; url: string; revision: number; text: string };
type Section = { heading: string; text: string };

// Fix the characters without changing any words.
function cleanText(text: string): string {
  const paragraphs = text
    .replace(/[\u00ad\ufeff]/g, "") // invisible characters that split words: "concen-tra-tions"
    .replace(/\u2011/g, "-") // special hyphen, looks the same as "-" but doesn't match it
    .replace(/[ \t\u00a0\u202f]+/g, " ") // several or special spaces become one normal space
    .split("\n")
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "");

  // "The flight directors were:" with nothing after it: the table is missing from the plain text.
  while (paragraphs.at(-1)?.endsWith(":")) paragraphs.pop();
  return paragraphs.join("\n");
}

function toSections(text: string): Section[] {
  // Splitting on "== Heading ==" gives: intro, marks, heading, body, marks, heading, body, ...
  const parts = text.split(/^(={2,}) (.+?) \1$/m);
  const sections: Section[] = [{ heading: "Introduction", text: cleanText(parts[0]) }];
  let path: string[] = [];

  for (let i = 1; i < parts.length; i += 3) {
    const level = parts[i].length - 2; // "==" is level 0, "===" is level 1
    path = [...path.slice(0, level), parts[i + 1]];
    if (path.some((heading) => SKIP.has(heading))) continue;
    sections.push({ heading: path.join(" > "), text: cleanText(parts[i + 2]) });
  }
  return sections.filter((section) => section.text !== "");
}

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

const articles: Raw[] = JSON.parse(await readFile(INPUT, "utf8"));
const cleaned = articles.map(({ text, ...article }) => {
  const sections = toSections(text);
  const after = sections.reduce((total, section) => total + countWords(section.text), 0);
  console.log(`${article.title}: ${sections.length} sections, ${countWords(text)} -> ${after} words`);
  return { ...article, sections };
});

await writeFile(OUTPUT, JSON.stringify(cleaned, null, 2) + "\n");
console.log(`Saved ${cleaned.length} articles to ${OUTPUT}`);
