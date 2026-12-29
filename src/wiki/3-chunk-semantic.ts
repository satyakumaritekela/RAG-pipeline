// Step 3d: Semantic chunks. Embed every sentence and start a new chunk where the meaning changes most.
import { SIZE, countWords, labelOf, loadSections, numbered, save, split, toSentences } from "./chunking.js";
import { dot, embed } from "./embedding.js";

const CUT_SHARE = 0.3; // in each article, cut at the 30% of places where neighbours are least alike

const sections = (await loadSections()).map((section) => {
  const label = labelOf(section);
  const limit = SIZE - countWords(label);
  // A sentence longer than a whole chunk still has to be split
  const sentences = toSentences(section.text).flatMap((sentence) => split(sentence, limit));
  return { section, label, limit, sentences };
});

const vectors = await embed(sections.flatMap(({ sentences }) => sentences), "minilm");

// similarities[i]: how alike sentence i and the one before it are, in the same section
let at = 0;
const measured = sections.map((item) => {
  const own = vectors.slice(at, (at += item.sentences.length));
  return { ...item, similarities: own.map((vector, i) => (i === 0 ? 1 : dot(own[i - 1], vector))) };
});

const thresholds = new Map<string, number>();
for (const title of new Set(measured.map(({ section }) => section.title))) {
  const all = measured
    .filter(({ section }) => section.title === title)
    .flatMap(({ similarities }) => similarities.slice(1))
    .sort((a, b) => a - b);
  thresholds.set(title, all[Math.floor(all.length * CUT_SHARE)]);
}

const make = numbered("semantic");
const chunks = measured.flatMap(({ section, label, limit, sentences, similarities }) => {
  const bodies: string[] = [];
  sentences.forEach((sentence, i) => {
    const last = bodies.at(-1);
    const newTopic = similarities[i] < thresholds.get(section.title)!;
    if (last === undefined || newTopic || countWords(last) + countWords(sentence) > limit) bodies.push(sentence);
    else bodies[bodies.length - 1] = `${last} ${sentence}`;
  });
  return bodies.map((body) => make(section, `${label}\n${body}`));
});
await save("semantic", chunks);
