// Step 2, second source: clean the PDF text and give it the same shape as the Wikipedia articles.
// A PDF only knows where each line is printed, so its lines have to be joined back into paragraphs.
import { readFile, writeFile } from "node:fs/promises";

const INPUT = "data/wiki/1-raw-pdf.json";
const OUTPUT = "data/wiki/2-clean-pdf.json";
const PAGE_HEADER = /^Artemis I Press Kit Back to Table of Contents \d+\s*/;
const CONTENTS_PAGE = 2;
// People's phone numbers and emails, and lists of links: not needed for answers
const SKIP = new Set(["Contacts", "Additional Multimedia Materials"]);

const { title, url, pages }: { title: string; url: string; pages: string[] } = JSON.parse(await readFile(INPUT, "utf8"));
const knownWords = new Set(pages.join(" ").toLowerCase().match(/[a-z]+/g));

function cleanPage(page: string): string {
  return (
    page
      .replace(PAGE_HEADER, "")
      .replaceAll("\r\n", "\n")
      // U+FFFE marks a word cut at the end of a line. "sur|face" is one word, because "surface" is used
      // elsewhere in the document. "high|speed" isn't, so it gets its hyphen back.
      .replace(/([A-Za-z]+)\ufffe([A-Za-z]+)/g, (_, start: string, end: string) =>
        knownWords.has((start + end).toLowerCase()) ? start + end : `${start}-${end}`,
      )
      .replace(/ \n(?!•)/g, " ") // a line ending with a space continues on the next line
      .replace(/[ \t\u00a0\u202f]+/g, " ")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "")
      .join("\n")
  );
}

// The contents page says where each section starts: "Countdown Timeline 12"
const contents = [...pages[CONTENTS_PAGE - 1].matchAll(/^(.+?) (\d+)\r?$/gm)].map(([, heading, page]) => ({
  heading,
  start: Number(page),
}));

const sections = pages.flatMap((text, i) => {
  const page = i + 1;
  const heading = contents.findLast(({ start }) => start <= page)?.heading;
  if (!heading || SKIP.has(heading)) return []; // no heading: the cover and the contents page
  return [{ heading, text: cleanPage(text), url: `${url}#page=${page}` }]; // opens the PDF at this page
});

await writeFile(OUTPUT, JSON.stringify([{ title, url, sections }], null, 2) + "\n");
console.log(`${title}: kept ${sections.length} of ${pages.length} pages, saved to ${OUTPUT}`);
