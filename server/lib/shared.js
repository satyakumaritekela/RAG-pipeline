// Shared by rewrite.js and answer.js. The two prompts there are copies of the ones in src/wiki.
const ALLOWED_ORIGIN = "https://satyakumaritekela.github.io";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const MODEL = "gemini-3.5-flash-lite";
export const MAX_QUESTION = 300; // characters

const headers = {
  "access-control-allow-origin": ALLOWED_ORIGIN,
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};

export const reply = (status, body) => Response.json(body, { status, headers });
export const preflight = () => new Response(null, { status: 204, headers });

// Every question uses some of the free Gemini allowance, so only this site's pages may ask.
export const fromOurPage = (request) => request.headers.get("origin") === ALLOWED_ORIGIN;

export const isText = (value, max) => typeof value === "string" && value.trim() !== "" && value.length <= max;

export class BusyError extends Error {}

export async function askGemini(instructions, message, timeout) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const request = {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: MODEL,
      reasoning_effort: "low",
      messages: [
        { role: "system", content: instructions },
        { role: "user", content: message },
      ],
    }),
    signal: AbortSignal.timeout(timeout), // covers both tries
  };
  let response = await fetch(GEMINI_URL, request);
  if (response.status >= 500) {
    // Gemini is sometimes overloaded for a moment, so wait a second and try once more
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    response = await fetch(GEMINI_URL, request);
  }
  if (response.status === 429) throw new BusyError("Gemini's limit for this minute or day is used up");
  if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
  const text = (await response.json()).choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("Gemini returned no text");
  return text;
}
