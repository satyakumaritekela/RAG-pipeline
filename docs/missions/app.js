import { ANSWER_URL, REWRITE_URL } from "../config.js?v=c8759193";
import { embed, isLoaded, loadModel } from "../model.js?v=c8759193";

const MODELS = "../models/";
const TURNS = 3; // earlier questions sent along, so "When did it land?" makes sense

const form = document.querySelector("#form");
const input = document.querySelector("#question");
const askButton = document.querySelector("#ask");
const starters = document.querySelector("#starters");
const chat = document.querySelector("#chat");
const history = [];

async function post(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(35_000),
  }).catch((error) => {
    throw new Error("The answer service couldn’t be reached. Try again, or try another network.", { cause: error });
  });
  if (response.status === 503) throw new Error("Too many questions right now. Wait a minute, then ask again.");
  if (!response.ok) throw new Error("Something went wrong while answering. Try asking again.");
  return response.json();
}

function add(parent, tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  parent.append(element);
  return element;
}

// Turns each "[1]" or "[1, 3]" in the answer into links to the sources below it.
function addText(paragraph, text, sources, turn) {
  const known = new Set(sources.map(({ number }) => number));
  for (const part of text.split(/(\[[\d,\s]+\])/)) {
    const numbers = /^\[[\d,\s]+\]$/.test(part) ? part.match(/\d+/g).map(Number).filter((n) => known.has(n)) : [];
    if (numbers.length === 0) {
      paragraph.append(part);
      continue;
    }
    for (const number of numbers) {
      const link = add(paragraph, "a", "cite", String(number));
      link.href = `#source-${turn}-${number}`;
      link.setAttribute("aria-label", `Source ${number}`);
    }
  }
}

function showAnswer(answer, { text, sources }, question, query, turn) {
  answer.replaceChildren();
  if (query !== question) add(answer, "p", "searched", `Searched for: ${query}`);
  addText(add(answer, "p", "reply"), text, sources, turn);
  if (sources.length === 0) return;

  const list = add(answer, "ol", "sources");
  for (const { number, title, heading, url, text: found } of sources) {
    const item = add(list, "li");
    item.id = `source-${turn}-${number}`;
    item.value = number;
    const page = url.match(/#page=(\d+)$/)?.[1];
    const link = add(item, "a", "", `${title}, ${page ? `page ${page}` : heading.split(" > ").at(-1)}`);
    link.href = url;
    // The first line repeats the title and heading. It is there for the search, not for people.
    add(item, "p", "", found.split("\n").slice(1).join(" "));
  }
}

async function ask(question) {
  askButton.disabled = true;
  starters.hidden = true;
  const turn = history.length;
  const bubble = add(chat, "p", "question", question);
  const answer = add(chat, "div", "answer");
  add(answer, "p", "status", isLoaded() ? "Looking through the sources…" : "Loading the language model. This happens once…");
  bubble.scrollIntoView({ block: "end" });
  try {
    // The model loads while the question is rewritten
    const [{ query }] = await Promise.all([
      post(REWRITE_URL, { question, history: history.slice(-TURNS) }),
      loadModel(MODELS).catch((error) => {
        throw new Error("The language model couldn’t load. Try again, or try another network.", { cause: error });
      }),
    ]);
    answer.firstChild.textContent = "Looking through the sources…";
    const result = await post(ANSWER_URL, { question: query, vector: await embed(query, MODELS) });
    showAnswer(answer, result, question, query, turn);
    history.push({ question, answer: result.text });
  } catch (error) {
    console.error(error);
    answer.replaceChildren();
    add(answer, "p", "status", error.message);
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
