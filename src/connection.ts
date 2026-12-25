import { QdrantClient } from "@qdrant/js-client-rest";

export function connect(): QdrantClient {
  const url = process.env.QDRANT_URL;
  if (!url) {
    throw new Error("QDRANT_URL is missing. Copy .env.example to .env first.");
  }
  // The client assumes port 6333 when the URL has none; Qdrant Cloud also answers on 443.
  const { port, protocol } = new URL(url);
  return new QdrantClient({
    url,
    port: Number(port) || (protocol === "https:" ? 443 : 6333),
    apiKey: process.env.QDRANT_API_KEY || undefined,
  });
}
