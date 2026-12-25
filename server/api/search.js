// The chat page sends a question's vector here. This function adds the secret key and asks Qdrant,
// because Qdrant Cloud refuses direct calls from web pages.
const ALLOWED_ORIGIN = "https://satyakumaritekela.github.io";
const COLLECTION = "quotes";
const VECTOR_SIZE = 384;
const LIMIT = 3;
const MIN_SCORE = 0.3; // below this, a quote is not really about the question

const headers = {
  "access-control-allow-origin": ALLOWED_ORIGIN,
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};

function reply(status, body) {
  return Response.json(body, { status, headers });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export async function POST(request) {
  const { QDRANT_URL, QDRANT_API_KEY } = process.env;
  if (!QDRANT_URL || !QDRANT_API_KEY) {
    console.error("QDRANT_URL or QDRANT_API_KEY is not set");
    return reply(500, { error: "The search is not set up" });
  }

  const vector = (await request.json().catch(() => null))?.vector;
  const valid =
    Array.isArray(vector) && vector.length === VECTOR_SIZE && vector.every(Number.isFinite);
  if (!valid) return reply(400, { error: `Send { "vector": [${VECTOR_SIZE} numbers] }` });

  try {
    const response = await fetch(`${QDRANT_URL}/collections/${COLLECTION}/points/query`, {
      method: "POST",
      headers: { "content-type": "application/json", "api-key": QDRANT_API_KEY },
      body: JSON.stringify({
        query: vector,
        limit: LIMIT,
        score_threshold: MIN_SCORE,
        with_payload: true,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error(`Qdrant answered ${response.status}`);
    const { result } = await response.json();
    return reply(200, { points: result.points.map(({ score, payload }) => ({ score, payload })) });
  } catch (error) {
    console.error(error);
    return reply(502, { error: "The quotes database did not answer" });
  }
}
