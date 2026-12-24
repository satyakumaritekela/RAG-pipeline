# RAG-pipeline

Learning RAG with TypeScript and the Qdrant vector database.

The same indexing program is written twice, in TypeScript and in Python. Both embed
`data/sample-documents.json` with all-MiniLM-L6-v2 and store it in the `documents` collection.

## Setup

1. Create your settings: `cp .env.example .env`
2. Start Qdrant locally, or put a Qdrant Cloud URL and key in `.env`

`.env` holds secrets and is ignored by git.

## TypeScript

```bash
npm install
npm run index
```

## Python

```bash
python3 -m venv .venv
.venv/bin/pip install -r python/requirements.txt
.venv/bin/python python/indexing.py
```
