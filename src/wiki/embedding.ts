// Turns text into vectors. The same model must embed the chunks and the questions.
import { pipeline } from "@huggingface/transformers";

// pooling: how a model turns one vector per token into one vector for the whole text. Each model was
// trained one way: "mean" averages all of them, "cls" takes the first.
// questionPrefix: some models were trained with this sentence before every question, but not before chunks.
const PREFIX = "Represent this sentence for searching relevant passages: ";
export const MODELS = {
  minilm: { name: "Xenova/all-MiniLM-L6-v2", pooling: "mean", questionPrefix: "" },
  bge: { name: "Xenova/bge-small-en-v1.5", pooling: "cls", questionPrefix: PREFIX },
  arctic: { name: "Snowflake/snowflake-arctic-embed-s", pooling: "cls", questionPrefix: PREFIX },
} as const;
export type ModelName = keyof typeof MODELS;
export const DEFAULT_MODEL: ModelName = "minilm";

const BATCH_SIZE = 32;

export function modelFrom(name: string = DEFAULT_MODEL): ModelName {
  if (!Object.hasOwn(MODELS, name)) throw new Error(`Unknown model "${name}". Use ${Object.keys(MODELS).join(", ")}.`);
  return name as ModelName;
}

export async function embed(texts: string[], model: ModelName): Promise<number[][]> {
  const { name, pooling } = MODELS[model];
  const extract = await pipeline("feature-extraction", name, { dtype: "fp32" });
  const vectors: number[][] = [];
  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    // normalize: every vector gets length 1, so a dot product is the cosine similarity
    const output = await extract(texts.slice(start, start + BATCH_SIZE), { pooling, normalize: true });
    vectors.push(...(output.tolist() as number[][]));
  }
  return vectors;
}

export const embedQuestions = (questions: string[], model: ModelName) =>
  embed(questions.map((question) => MODELS[model].questionPrefix + question), model);

export const dot = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);
