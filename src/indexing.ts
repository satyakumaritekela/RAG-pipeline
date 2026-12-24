import { QdrantClient } from "@qdrant/js-client-rest";

const url = process.env.QDRANT_URL;
if (!url) {
  throw new Error("QDRANT_URL is missing. Copy .env.example to .env first.");
}

const client = new QdrantClient({
  url,
  apiKey: process.env.QDRANT_API_KEY || undefined,
});

// Check the connection. The indexing steps (load, chunk, embed, store) go below.
const { collections } = await client.getCollections();
console.log(`Connected to Qdrant. Collections: ${collections.length}`);
