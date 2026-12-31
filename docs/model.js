// Runs the embedding model in the visitor's browser. Both chat pages use it.
const LIBRARY = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
const MODEL = "Xenova/all-MiniLM-L6-v2"; // must be the same model used for indexing

// The model (about 23 MB) downloads once, on the first question. The browser then caches it.
let model;
async function startModel(modelPath) {
  const { env, pipeline } = await import(LIBRARY);
  // The model is served from this site, so networks that block huggingface.co still work.
  env.allowLocalModels = true;
  env.allowRemoteModels = false;
  env.localModelPath = modelPath; // must be relative: the library skips full URLs here
  // q8 is a compressed version of the indexing model. Its vectors are close enough to compare.
  return pipeline("feature-extraction", MODEL, { dtype: "q8" });
}

export function loadModel(modelPath) {
  model ??= startModel(modelPath).catch((error) => {
    model = undefined; // allow another try
    throw new Error("The language model couldn’t load", { cause: error });
  });
  return model;
}

export async function embed(question, modelPath) {
  const extract = await loadModel(modelPath);
  const output = await extract([question], { pooling: "mean", normalize: true });
  return output.tolist()[0];
}

export const isLoaded = () => model !== undefined;
