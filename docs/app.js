import { SEARCH_URL } from "./config.js?v=c8759193";
import { embed, isLoaded } from "./model.js?v=c8759193";

const MIN_SCORE = 0.3; // the lowest score the server returns, used to size the quotes

const form = document.querySelector("#form");
const input = document.querySelector("#question");
const askButton = document.querySelector("#ask");
const starters = document.querySelector("#starters");
const chat = document.querySelector("#chat");

async function retrieve(question) {
  const vector = await embed(question, "./models/");

  const response = await fetch(SEARCH_URL, {
    signal: AbortSignal.timeout(20_000),
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ vector }),
  }).catch((error) => {
    throw new Error("The quote search couldn’t be reached", { cause: error });
  });
  if (!response.ok) throw new Error(`The quote search answered with error ${response.status}`);
  return (await response.json()).points;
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
  const firstTime = !isLoaded();
  add(answer, "p", "status", firstTime ? "Loading the language model. This happens once…" : "Searching…");
  bubble.scrollIntoView({ block: "end" });
  try {
    showQuotes(answer, await retrieve(question));
  } catch (error) {
    console.error(error);
    answer.replaceChildren();
    add(
      answer,
      "p",
      "status",
      `${error.message}. Your network may be blocking it: try another connection, then ask again.`,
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
