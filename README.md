# RAG-pipeline

Learning RAG with TypeScript, Python and the Qdrant vector database.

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

## Quotes search

2,504 quotes in the `quotes` collection, searchable by meaning.

1. **Load** the [english_quotes](https://huggingface.co/datasets/Abirate/english_quotes) dataset
   (quotes from Goodreads, collected by Abirate, CC BY 4.0)
2. **Clean** it: repair broken characters, remove stray punctuation, drop duplicates
3. **Chunk**: not needed, one quote is one chunk
4. **Embed** each quote into 384 numbers
5. **Store** each vector with its payload: text, author and tags
6. **Retrieve**: embed the question with the same model and find the closest vectors

```bash
npm run quotes:index
npm run quotes:retrieve -- "How do I deal with failure?"
```

```bash
.venv/bin/python python/quotes_indexing.py
.venv/bin/python python/quotes_retrieval.py "How do I deal with failure?"
```

## Chat pages

### Quotes

Live at https://satyakumaritekela.github.io/RAG-pipeline/

1. `docs/` is a static page on GitHub Pages. The embedding model
   ([all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2), Apache 2.0) is served from
   `docs/models/` and turns the question into a vector in the visitor's browser.
2. The page sends the vector to `server/api/search.js`, a Vercel function.
3. The function adds the secret Qdrant key, searches the `quotes` collection and returns the matches.

The function is needed because Qdrant Cloud refuses direct calls from web pages, and because a key
in a web page is public. Its settings, `QDRANT_URL` and `QDRANT_API_KEY`, live in the Vercel project
`rag-pipeline-search`. After changing `docs/`, change the `?v=` numbers so browsers fetch the update.

### Space missions

`docs/missions/` answers questions with the Wikipedia pipeline described below.

1. The page sends the question and the last three turns to `server/api/rewrite.js`, which asks Gemini for a clear question.
2. The browser turns that question into a vector.
3. `server/api/answer.js` searches the `wiki` collection and lets Gemini answer from the texts it finds.

These two functions also need `GEMINI_API_KEY` in the Vercel project. They refuse requests from other
websites. Gemini's free limit is 15 requests a minute, which is about 7 questions.

## Wikipedia RAG, step by step

A basic RAG pipeline over 10 long Wikipedia articles about space missions and one PDF, NASA's Artemis I
Press Kit. There is one small file per step. The article titles are in `data/wiki/articles.json`.

| Step | TypeScript | Python | Output |
|---|---|---|---|
| 1. Load | `npm run wiki:load` | `.venv/bin/python python/wiki/step1_load.py` | `data/wiki/1-raw.json` |
| 2. Clean | `npm run wiki:clean` | `.venv/bin/python python/wiki/step2_clean.py` | `data/wiki/2-clean.json` |
| 1. Load the PDF | `npm run wiki:load:pdf` | `.venv/bin/python python/wiki/step1_load_pdf.py` | `data/wiki/1-raw-pdf.json` (not in Git) |
| 2. Clean the PDF | `npm run wiki:clean:pdf` | `.venv/bin/python python/wiki/step2_clean_pdf.py` | `data/wiki/2-clean-pdf.json` |
| 3. Chunk, fixed size | `npm run wiki:chunk:fixed` | `.venv/bin/python python/wiki/step3_chunk_fixed.py` | `data/wiki/chunks/fixed.json`, `sliding.json` |
| 3. Chunk, structured | `npm run wiki:chunk:structured` | `.venv/bin/python python/wiki/step3_chunk_structured.py` | `data/wiki/chunks/structured.json` |
| 3. Chunk, parent-child | `npm run wiki:chunk:parent-child` | `.venv/bin/python python/wiki/step3_chunk_parent_child.py` | `data/wiki/chunks/parent-child.json`, `parents.json`, and `pdf-` versions |
| 3. Chunk, semantic | `npm run wiki:chunk:semantic` | `.venv/bin/python python/wiki/step3_chunk_semantic.py` | `data/wiki/chunks/semantic.json` |
| 4. Embed | `npm run wiki:embed` | `.venv/bin/python python/wiki/step4_embed.py` | `data/wiki/embeddings/` (not in Git) |
| 5. Store | `npm run wiki:store` | `.venv/bin/python python/wiki/step5_store.py` | the `wiki` collection in Qdrant |
| 6. Retrieve | `npm run wiki:retrieve -- "Why was Cassini destroyed?"` | `.venv/bin/python python/wiki/step6_retrieve.py "Why was Cassini destroyed?"` | the 5 best texts with their sources |
| 7. Generate | `npm run wiki:ask -- "Why was Cassini destroyed?"` | `.venv/bin/python python/wiki/step7_generate.py "Why was Cassini destroyed?"` | an answer with its sources, written by Gemini |

Step 7 first rewrites the question, so a follow-up can be searched. Give it several questions to try a conversation:
`npm run wiki:ask -- "What is Chandrayaan-3?" "When did it land?"`. `questions-vague.json` has 12 vague questions and
follow-ups for testing this.

`chunking.ts` / `chunking.py`, `embedding.ts` / `embedding.py`, and `retrieval.ts` / `retrieval.py` hold the code the steps share.

The article text is from Wikipedia and its contributors, under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each article in the output keeps its
link and revision number.

`data/wiki/questions.json` holds 15 test questions for comparing the chunking methods. Each has an answer
and `evidence`: exact quotes from the articles. A chunk counts as correct if it contains one of them.
`questions-pdf.json` has 8 more about the PDF.

### Which chunks and which model?

Right chunk in the top 5, out of 15 questions, with the mean reciprocal rank (1.00 is perfect) in brackets:

| Chunking | all-MiniLM-L6-v2 | bge-small-en-v1.5 | snowflake-arctic-embed-s |
|---|---|---|---|
| Fixed size | 12 (0.54) | 13 (0.55) | 11 (0.54) |
| Sliding window | 11 (0.53) | 13 (0.62) | 11 (0.51) |
| Structured | 14 (0.70) | 13 (0.65) | 12 (0.71) |
| **Parent-child** | **15 (0.77)** | 15 (0.74) | 15 (0.81) |
| Semantic | 14 (0.51) | 12 (0.55) | 11 (0.63) |

The pipeline uses parent-child chunks with all-MiniLM-L6-v2. Parent-child won with every model, but gives the
LLM about 1,350 words instead of 500. The models are too close to separate with 15 questions, so the smallest
one stays. To compare them again:

```bash
npm run wiki:embed -- all minilm
npm run wiki:evaluate -- minilm
```
