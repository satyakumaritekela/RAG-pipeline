// Step 7: Generate. The whole pipeline: rewrite the question, retrieve the best texts, answer from them.
//   npm run wiki:ask -- "Why was Cassini destroyed?"
//   npm run wiki:ask -- "What is Chandrayaan-3?" "When did it land?"     each question can follow the one before
import { answer } from "./generation.js";
import type { Turn } from "./rewriting.js";

const questions = process.argv.slice(2);
if (questions.length === 0) throw new Error('Add a question: npm run wiki:ask -- "Why was Cassini destroyed?"');

const history: Turn[] = [];
for (const question of questions) {
  const { query, text, sources } = await answer(question, history);
  console.log(`Question: ${question}`);
  if (query !== question) console.log(`Searched for: ${query}`);
  console.log(`\n${text}\n`);
  for (const { number, title, heading, url } of sources) console.log(`[${number}] ${title} > ${heading}\n    ${url}`);
  console.log();
  history.push({ question, answer: text });
}
