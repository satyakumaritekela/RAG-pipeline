// Step 6: Retrieve. Ask a question and see which texts the LLM would get.
//   npm run wiki:retrieve -- "Why was Cassini destroyed?"
import { countWords } from "./chunking.js";
import { retrieve } from "./retrieval.js";

const question = process.argv.slice(2).join(" ");
const sources = await retrieve(question);

console.log(`Question: ${question}\n`);
if (sources.length === 0) console.log("Nothing in the documents is close enough to this question.");
sources.forEach(({ score, title, heading, url, text, parentText }, i) => {
  console.log(`[${i + 1}] ${score.toFixed(3)}  ${title} > ${heading}`);
  console.log(`    ${text.split("\n").slice(1).join(" ")}`); // without the label, which is printed above
  console.log(`    ${url}  (the LLM gets ${countWords(parentText)} words)\n`);
});
