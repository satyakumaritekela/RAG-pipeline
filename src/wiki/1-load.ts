// Step 1: Load. Download each Wikipedia article as plain text and save it unchanged.
// Keeping the raw text means later steps can be changed and re-run without downloading again.
import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";

const API = "https://en.wikipedia.org/w/api.php";
const TITLES = "data/wiki/articles.json";
const OUTPUT = "data/wiki/1-raw.json";
const PAUSE = 2; // seconds between articles, to be polite to a free service
const MAX_TRIES = 5;

type Article = { title: string; url: string; revision: number; text: string };

// 429 means "too many requests": wait as long as Wikipedia asks, or a little longer each time.
async function get(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, {
      headers: { "user-agent": "basic-rag-pipeline/1.0" }, // Wikipedia asks scripts to name themselves
      signal: AbortSignal.timeout(30_000),
    });
    if (response.ok) return response;
    if (response.status !== 429 || attempt === MAX_TRIES) {
      throw new Error(`Wikipedia answered ${response.status}`);
    }
    const seconds = Number(response.headers.get("retry-after")) || 5 * attempt;
    console.log(`Wikipedia asked us to slow down. Waiting ${seconds} seconds...`);
    await sleep(seconds * 1000);
  }
}

async function load(title: string): Promise<Article> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    prop: "extracts|info",
    explaintext: "1", // plain text instead of HTML; headings look like "== History =="
    inprop: "url",
    redirects: "1",
    titles: title,
  });
  const response = await get(`${API}?${params}`);
  const page = (await response.json()).query?.pages?.[0];
  if (!page?.extract) throw new Error(`${title}: no such article`);
  return { title: page.title, url: page.canonicalurl, revision: page.lastrevid, text: page.extract };
}

const titles: string[] = JSON.parse(await readFile(TITLES, "utf8"));
const articles: Article[] = [];
for (const title of titles) {
  if (articles.length > 0) await sleep(PAUSE * 1000);
  const article = await load(title);
  articles.push(article);
  console.log(`${article.title}: ${article.text.split(/\s+/).length} words`);
}

await writeFile(OUTPUT, JSON.stringify(articles, null, 2) + "\n");
console.log(`Saved ${articles.length} articles to ${OUTPUT}`);
