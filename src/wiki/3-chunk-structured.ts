// Step 3b: Structured (recursive) chunks. Keep a section whole if it fits. If not, split it into
// paragraphs, then sentences, then words. The splitting itself is `split` in chunking.ts.
import { SIZE, countWords, labelOf, loadSections, numbered, save, split } from "./chunking.js";

const make = numbered("structured");
const chunks = (await loadSections()).flatMap((section) => {
  const label = labelOf(section);
  return split(section.text, SIZE - countWords(label)).map((body) => make(section, `${label}\n${body}`));
});
await save("structured", chunks);
