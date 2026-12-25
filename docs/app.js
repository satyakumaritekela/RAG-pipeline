import { COLLECTION, QDRANT_READ_ONLY_KEY, QDRANT_URL } from "./config.js";

const LIBRARY = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
const MODEL = "Xenova/all-MiniLM-L6-v2"; // must be the same model used for indexing
const MIN_SCORE = 0.3; // below this, a quote is not really about the question

const form = document.querySelector("#form");
const input = document.querySelector("#question");
const askButton = document.querySelector("#ask");
const starters = document.querySelector("#starters");
const chat = document.querySelector("#chat");

// The model (about 23 MB) downloads once, on the first question. The browser then caches it.
let model;
async function startModel() {
  const { env, pipeline } = await import(LIBRARY);
  // The model is served from this site, so networks that block huggingface.co still work.
  env.allowLocalModels = true;
  env.allowRemoteModels = false;
  env.localModelPath = "./models/"; // must stay relative: the library skips full URLs here
  // q8 is a compressed version of the indexing model. Its vectors are close enough to compare.
  return pipeline("feature-extraction", MODEL, { dtype: "q8" });
}

function loadModel() {
  model ??= startModel().catch((error) => {
    model = undefined; // allow another try
    throw new Error("The language model couldn’t load", { cause: error });
  });
  return model;
}

async function retrieve(question) {
  const embed = await loadModel();
  const output = await embed([question], { pooling: "mean", normalize: true });
  const [vector] = output.tolist();

  const response = await fetch(`${QDRANT_URL}/collections/${COLLECTION}/points/query`, {
    signal: AbortSignal.timeout(20_000),
    method: "POST",
    headers: { "content-type": "application/json", "api-key": QDRANT_READ_ONLY_KEY },
    body: JSON.stringify({
      query: vector,
      limit: 3,
      score_threshold: MIN_SCORE,
      with_payload: true,
    }),
  }).catch((error) => {
    throw new Error("The quotes database couldn’t be reached", { cause: error });
  });
  if (!response.ok) throw new Error(`The quotes database answered with error ${response.status}`);
  return (await response.json()).result.points;
}

function add(parent, tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  parent.append(element);
  return element;
}

function showQuotes(answer, points) {
  answer.replaceChildren();
  if (points.length === 0) {
    add(answer, "p", "status", "No quote comes close to that. Try a feeling, a person or an idea.");
    return;
  }
  for (const { score, payload } of points) {
    const figure = add(answer, "figure");
    const closeness = Math.min(1, Math.max(0, (score - MIN_SCORE) / 0.4));
    const quote = add(figure, "blockquote", payload.text.length > 280 ? "long" : "", payload.text);
    quote.style.setProperty("--closeness", closeness);
    const caption = add(figure, "figcaption");
    add(caption, "b", "", payload.author);
    const disputed = payload.tags.some((tag) => tag.startsWith("misattributed"));
    caption.append(`${disputed ? " (attribution disputed)" : ""}, similarity ${score.toFixed(2)}`);
  }
}

async function ask(question) {
  askButton.disabled = true;
  starters.hidden = true;
  const bubble = add(chat, "p", "question", question);
  const answer = add(chat, "div", "answer");
  const firstTime = !model;
  add(answer, "p", "status", firstTime ? "Loading the language model. This happens once…" : "Searching…");
  bubble.scrollIntoView({ block: "end" });
  try {
    if (!QDRANT_READ_ONLY_KEY) throw new Error("QDRANT_READ_ONLY_KEY is empty in config.js");
    showQuotes(answer, await retrieve(question));
  } catch (error) {
    console.error(error);
    answer.replaceChildren();
    add(
      answer,
      "p",
      "status",
      QDRANT_READ_ONLY_KEY
        ? `${error.message}. Your network may be blocking it: try another connection, then ask again.`
        : "This page isn’t connected yet. Its owner needs to add a read-only Qdrant key to config.js.",
    );
  } finally {
    askButton.disabled = false;
    bubble.scrollIntoView({ block: "start" });
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question || askButton.disabled) return;
  input.value = "";
  ask(question);
});

starters.addEventListener("click", (event) => {
  if (event.target.matches("button") && !askButton.disabled) ask(event.target.textContent);
});
