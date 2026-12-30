// Step 7: Generate. The whole pipeline: retrieve the best texts, then let the LLM answer from them.
//   npm run wiki:ask -- "Why was Cassini destroyed?"
import { answer } from "./generation.js";

const question = process.argv.slice(2).join(" ");
const { text, sources } = await answer(question);

console.log(`Question: ${question}\n\n${text}\n`);
for (const { number, title, heading, url } of sources) console.log(`[${number}] ${title} > ${heading}\n    ${url}`);
