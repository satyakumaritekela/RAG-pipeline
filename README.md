# RAG-pipeline

Learning RAG with TypeScript and the Qdrant vector database.

The same programs are written twice, in TypeScript and in Python. Indexing embeds
`data/sample-documents.json` with all-MiniLM-L6-v2 and stores it in the `documents` collection.
Retrieval then finds the stored documents closest to a question.

## Setup

1. Create your settings: `cp .env.example .env`
2. Start Qdrant locally, or put a Qdrant Cloud URL and key in `.env`

`.env` holds secrets and is ignored by git.

## TypeScript

```bash
npm install
npm run index
npm run retrieve -- "How do I take time off work?"
```

## Python

```bash
python3 -m venv .venv
.venv/bin/pip install -r python/requirements.txt
.venv/bin/python python/indexing.py
.venv/bin/python python/retrieval.py "How do I take time off work?"
```
