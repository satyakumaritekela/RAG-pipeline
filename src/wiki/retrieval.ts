// Finds the texts that can answer a question. Step 7 uses this too.
import { connect } from "../connection.js";
import { DEFAULT_MODEL, embedQuestions } from "./embedding.js";

const COLLECTION = "wiki";
const LIMIT = 5; // parent texts for the LLM
// Measured with MiniLM: unrelated questions scored 0.25 at most, correct texts 0.50 at least.
// Another model needs its own number.
const MIN_SCORE = 0.35;

export type Source = {
  score: number;
  title: string;
  heading: string;
  url: string; // the exact version of the article that was stored
  text: string; // the small child that matched
  parentText: string; // what the LLM reads
};

export async function retrieve(question: string): Promise<Source[]> {
  // 1. Clean the question
  const query = question.replace(/\s+/g, " ").trim();
  if (!query) throw new Error("The question is empty.");

  // 2. Embed it with the same model as the chunks
  const [vector] = await embedQuestions([query], DEFAULT_MODEL);

  // 3. Search the children, but take only the best one from each parent. Otherwise the LLM could get
  //    the same parent text several times.
  const { groups } = await connect().queryGroups(COLLECTION, {
    query: vector,
    group_by: "parentId",
    group_size: 1,
    limit: LIMIT,
    score_threshold: MIN_SCORE, // return nothing rather than something unrelated
    with_payload: true,
  });

  // 4. Keep what the LLM and the reader need
  return groups.map(({ hits: [best] }) => {
    const { title, heading, url, revision, text, parentText } = best.payload as Record<string, string>;
    return { score: best.score, title, heading, url: `${url}?oldid=${revision}`, text, parentText };
  });
}
