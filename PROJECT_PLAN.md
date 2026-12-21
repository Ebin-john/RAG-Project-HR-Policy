# Project Plan — RAG HR Policy Chatbot (Full-Stack Extension)

Extending the existing terminal-based RAG chatbot into a full-stack web application
with a **FastAPI backend** and a **Next.js (React) frontend**, where a person can have
a conversation through a UI.

> **Scope note:** This plan is **local-development only**. Docker is intentionally
> deferred to the very end (see [Deferred](#deferred-not-in-scope-now)). Everything
> runs with two local dev servers until the app's shape is stable.

---

## Current state (starting point)

- `chatbot.py` — a single linear script that:
  - Loads a PDF (`Inox_Consultancy_HR_Policy_Draft.pdf`) with `PyPDFLoader`.
  - Splits into chunks (`RecursiveCharacterTextSplitter`, size 800 / overlap 100).
  - Embeds with HuggingFace `all-MiniLM-L6-v2`.
  - Stores/loads a FAISS index in `faiss_store/`.
  - **Auto-rebuilds the index when the PDF changes**, via a SHA-256 hash stored in
    `faiss_store/source_pdf.sha256` (compares current PDF hash vs. stored hash).
  - Answers questions with Google Gemini (`gemini-3.5-flash-lite`) through a
    `create_retrieval_chain` pipeline, in a terminal `input()` loop.
- `requirements.txt` — pinned, tested versions (LangChain 1.x split across
  `langchain-classic` / `langchain-core` / `langchain-text-splitters`).
- `.env` — holds `GOOGLE_API_KEY` (git-ignored).
- `.gitignore` — ignores `faiss_store/`, `.env`, `__pycache__/`, `rag/`, `venv/`.
- Tested end-to-end and confirmed working.

---

## Target structure

```
RAG Project/
├─ backend/
│  ├─ app/
│  │  ├─ main.py            # FastAPI app: lifespan, CORS, routes
│  │  ├─ rag_engine.py      # extracted from chatbot.py (hash-rebuild logic intact)
│  │  ├─ schemas.py         # Pydantic request/response models
│  │  └─ config.py          # env vars + paths
│  ├─ faiss_store/          # git-ignored, unchanged
│  ├─ Inox_Consultancy_HR_Policy_Draft.pdf
│  ├─ requirements.txt      # current pins + fastapi, uvicorn[standard]
│  └─ .env                  # GOOGLE_API_KEY (git-ignored)
├─ frontend/
│  ├─ app/
│  │  ├─ page.tsx           # chat page
│  │  └─ layout.tsx
│  ├─ components/
│  │  ├─ ChatWindow.tsx
│  │  ├─ MessageBubble.tsx
│  │  └─ SourcesPanel.tsx
│  ├─ lib/api.ts            # fetch/SSE client for the backend
│  └─ package.json
├─ chatbot.py               # kept as the original CLI demo
├─ PROJECT_PLAN.md          # this file
└─ readme                   # updated: architecture + local run steps
```

---

## Guiding principles

- **Separate the RAG engine from the interface.** Ingestion, indexing, and retrieval
  live in `rag_engine.py` so the same engine can serve a CLI, a web API, or anything
  else without duplicating logic.
- **Keep the tested logic intact.** The SHA-256 hash-based auto-rebuild stays exactly
  as it is — just wrapped for reuse, initialized once at startup instead of at import.
- **Ship a working app fast, then layer on polish.** Steps 1–3 give a demoable
  full-stack app; 4–5 make it portfolio-grade; 6–7 are optional depth.

---

## Build order

### Step 1 — Extract `rag_engine.py`

Move everything from `chatbot.py` **except the `input()` loop** into a reusable module.

- Keep the SHA-256 hash-rebuild logic exactly as tested.
- Wrap state so FAISS is built/loaded **once at startup**, not at import time.
- Expose:
  - `init_engine()` — builds or loads the FAISS index (called from FastAPI's
    `lifespan` startup event).
  - `answer(question) -> {answer, sources}` — wraps the existing retrieval chain and
    **surfaces `response["context"]`** as `sources` (page number + text snippet),
    which the current CLI discards.
- **Verification:** confirm `rag_engine.answer(...)` returns the same result as the
  current `chatbot.py` on the test question before moving on.

### Step 2 — FastAPI backend (non-streaming first)

- `lifespan` startup → call `init_engine()`.
- Routes:
  - `POST /chat` — body `{question: str, session_id?: str}` →
    `{answer: str, sources: [{page, snippet}]}`.
  - `GET /health` — liveness check.
- `schemas.py` — Pydantic models for the request/response bodies.
- **CORS** — allow `http://localhost:3000` (the Next.js dev origin).
- Add `fastapi` and `uvicorn[standard]` to `requirements.txt`.
- **Run:** `uvicorn app.main:app --reload` from `backend/`.

### Step 3 — Next.js chat UI (hit the non-streaming endpoint)

- Message list (user vs. assistant bubbles) + input box.
- `components/`: `ChatWindow.tsx`, `MessageBubble.tsx`, `SourcesPanel.tsx`.
- `lib/api.ts` — posts the question to `/chat`, renders the answer.
- **Run:** `npm run dev` from `frontend/`.
- **Milestone: full-stack app working end to end.**

### Step 4 — Add streaming

- Backend: switch `/chat` to `StreamingResponse` / Server-Sent Events wrapping
  `llm.stream()` so tokens are sent as they are generated.
- Frontend: consume the SSE stream and append tokens live.
- **Why now, not later:** streaming changes the response contract; retrofitting it
  after the frontend is built means redoing the fetch/render logic.

### Step 5 — Sources panel

- Under each assistant message, a collapsible **"Sources"** section listing the
  policy page/snippet that was retrieved (from `response["context"]`).
- This is the trust signal that makes an HR-policy bot credible and visibly shows
  off the RAG layer (not just "a chatbot").

### Step 6 — Conversation memory (optional v2)

- Add `session_id` and keep per-session chat history server-side
  (an in-memory dict is fine for a portfolio project).
- Swap `create_retrieval_chain` for a **history-aware retriever** chain
  (`create_history_aware_retriever`) so follow-ups like "what about sick leave?"
  resolve against prior turns.

### Step 7 — PDF upload (optional stretch)

- `POST /upload` — accept a new PDF, save it; the hash mismatch **auto-triggers a
  rebuild** (reusing the existing logic). Return success/indexing status.
- UI: drag-and-drop upload widget with indexing progress, then chat with the new doc.
- **Note:** if multiple users can upload different PDFs, each needs its own
  index/session rather than one shared global `vectorstore`.

---

## Deferred (not in scope now)

- **Docker / docker-compose** — added at the very end, once the backend/frontend
  split is stable and the app is ready to share or deploy. Because the two services
  are already decoupled, containerizing later is a clean add-on with no rework.
  Rationale for eventually adding it: reproducible environments (pins Python + Node
  versions), one-command startup, deploy-readiness, and portfolio signal.

---

## Running locally (target workflow)

Two terminals:

```bash
# Terminal 1 — backend
cd backend
# (activate venv)
uvicorn app.main:app --reload
# serves http://localhost:8000

# Terminal 2 — frontend
cd frontend
npm run dev
# serves http://localhost:3000
```

---

## README updates (to do alongside the build)

- New **Architecture** section (backend/frontend diagram).
- **Running locally** section with the two commands above.
- Keep the existing RAG + hash-rebuild explanation.
- Note that `chatbot.py` remains as the original CLI version (project history).

---

## Summary checklist

- [x] Step 1 — Extract `rag_engine.py`, verify parity with `chatbot.py`
- [x] Step 2 — FastAPI `/chat` (non-streaming) + `/health` + CORS
- [x] Step 3 — Next.js chat UI hitting the backend  ← **demoable milestone**
- [x] Step 4 — Streaming (backend SSE + frontend live tokens)
- [x] Step 5 — Sources panel in the UI
- [ ] Step 6 — (optional) Conversation memory / session history
- [ ] Step 7 — (optional) PDF upload endpoint + UI
- [ ] Deferred — Docker / docker-compose
- [x] README — architecture + local run instructions

> **Implementation note:** Steps 1–5 are built and verified end to end (backend
> endpoints tested, frontend builds clean and loads, CORS confirmed). Frontend uses
> **Next.js 15 + React 19** (the original Next 14 pin had unpatched security advisories).
> Steps 6–7 remain as the documented optional next phase.
```
