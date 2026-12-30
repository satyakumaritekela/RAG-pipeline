// One call to the LLM. Google offers its models in OpenAI's format too, and many other providers use the same
// format, so changing the provider means changing the address, the model and the key.
const URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const MODEL = "gemini-3.5-flash-lite"; // small and fast: the facts come from our texts, not from the model
const TRIES = 2;

export async function askGemini(instructions: string, message: string, timeout = 20_000): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is missing. Add it to .env first.");

  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(URL, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: MODEL,
          reasoning_effort: "low",
          messages: [
            { role: "system", content: instructions }, // our rules
            { role: "user", content: message }, // the question and the texts
          ],
        }),
        signal: AbortSignal.timeout(timeout), // better to fail than to leave someone waiting
      });
      // 429: too many requests this minute. Trying again now would only use up more of them.
      if (response.status === 429) attempt = TRIES;
      if (!response.ok) throw new Error(`Gemini answered ${response.status}: ${await response.text()}`);
      const text = (await response.json()).choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error("Gemini returned no text.");
      return text;
    } catch (error) {
      if (attempt === TRIES) throw error;
    }
  }
}
