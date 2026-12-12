# The Unreliable Museum

An AI-powered memory investigation and event reconstruction platform where multiple people contribute testimonies, photographs, documents, and voice recordings of the same event—using source-grounded Generative AI to surface agreements, detect contradictions, reconstruct branching timelines, and transform analyzed evidence into interactive 3D exhibitions.

---

## Unique Features

- **5-Second Product Clarity & 3D Evidence Network Hero (`/`)**: Dark obsidian-blue interface (`#070B14` / `#101827` / `#22D3EE` / `#34D399` / `#FB7185`), `Geist` + `Instrument Sans` + `IBM Plex Mono` typography, split-screen hero with an interactive Three.js Evidence Network featuring clickable testimony vertices, floating photograph planes, animated audio waveforms, and contradiction links.
- **No-Account Interactive AI Product Demo (`/#interactive-demo`)**: Edit three fictional witness statements live in the browser and trigger real rate-limited Gemini analysis (`POST /api/v1/ai/demo-analyze`)—or inspect clearly labeled precomputed baseline results—across extracted claims, contradictions, reconstructed timeline, and alternative hypotheses.
- **7-Step Investigation Studio & Application Dashboard (`/create`, `/dashboard`)**: Guided 7-step workflow (`Create Event` → `Add Contributors` → `Upload Evidence` → `Run AI Analysis` → `Review Contradictions` → `Virtual Exhibition` → `Publish & Share`) paired with a collapsible-sidebar Workspace Dashboard, real database metrics, invitation links, private Supabase Storage uploads, approval/rejection gates, and testimony version history.
- **AI Contradiction Engine & Interactive Map**: Structured claim extraction anchored by verbatim `claim_sources`, pairwise relationship classification (`agreement`, `contradiction`, `partial_agreement`, `unrelated`, `insufficient_evidence`), dynamic `@xyflow/react` layouts (`layered`, `radial`, `matrix`), witness/relationship filters, and expandable source inspection.
- **Parallel Realities & Fragmented Timeline**: Interactive split-screen and wipe-slider (`5%–95%`) perspective comparisons paired with branching multi-witness timelines highlighting agreed moments, disputed timestamps, and missing periods.
- **Memory Echoes & Evidence Inspector**: Synchronized audio waveform player with timestamped transcripts and speed controls (`0.75x–2x`), plus a zoomable (`1x–4x`) accessible modal Evidence Inspector (`role="dialog"`) supporting image/PDF/audio previews, side-by-side comparison, OCR observations, and separated AI interpretations.
- **Memory Evolution, Visitor Verdict & RAG AI Guide**: Word-level `v1 → v2` side-by-side diff visualization backed by version snapshots, evidence-cited community readings (distinct from factual verdicts), and a `pgvector`-grounded conversational AI Guide (`POST /api/v1/ai/{id}/ask`).
- **Immersive Navigable 3D Virtual Museum (`/museum` & `/museum/[slug]`)**: Multi-room React Three Fiber / Drei exhibition architecture generated from approved investigation data—complete with `WASD`/Arrow + click-to-move navigation, floorplan minimap, low-performance mode, WebGL context-loss recovery, and an accessible `2D Gallery` alternative.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16 (App Router, Turbopack, Cache Components), React 19, TypeScript, Tailwind CSS v4, Three.js, React Three Fiber, Drei, `@xyflow/react`, GSAP, Lenis, Framer Motion, Lucide Icons |
| **Backend** | Python 3.13, FastAPI, Pydantic v2, Uvicorn, httpx, PyJWT |
| **Database, Auth & Storage** | Supabase PostgreSQL, `pgvector` (`1536` dims), Supabase Auth (JWT + Row-Level Security), Private & Public Supabase Storage Buckets |
| **Generative AI** | Google Gemini API (`gemini-3.5-flash` with automatic `gemini-3.5-flash-lite` / `gemini-3.1-flash-lite` quota fallback, `gemini-embedding-001`), optional OpenAI provider toggle |
| **Deployment** | Vercel (Next.js frontend), Render (FastAPI backend), Supabase Cloud (PostgreSQL + Auth + Storage) |

---

## System Architecture

```text
+-------------------------------------------------------------------------+
|                    Next.js 16 Frontend (Vercel CDN)                     |
|  Landing / Explore / Collections / Exhibitions / 3D Museum / Studio     |
|  Supabase Browser Auth  <---->  Typed REST Client (src/lib/api.ts)      |
+-------------------------------+-----------------------------------------+
                                | HTTPS + Bearer JWT
                                v
+-------------------------------------------------------------------------+
|                   FastAPI REST API (Render Web Service)                 |
|  Auth Middleware · RBAC · Input Validation · Security Headers           |
|  AI Pipeline (Contradiction Engine, Timeline, Parallel, Audio, RAG)     |
+---------------+-------------------------------------+-------------------+
                | Service Role (Server-Only)          | Server-Only API Key
                v                                     v
+-------------------------------+     +-----------------------------------+
|      Supabase Platform        |     |        Generative AI API          |
|  Postgres + RLS + pgvector    |     |  Gemini (Primary) / OpenAI (Opt)  |
|  Auth · Storage (Signed URLs) |     |  Structured JSON · Vision · Audio |
+-------------------------------+     +-----------------------------------+
```

---

## Database Architecture

SQL migrations live sequentially under `supabase/migrations/`:

1. [`001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql): `profiles`, `exhibitions`, `exhibition_members`, `invitations`, `testimonies`, `testimony_versions`, `evidence`, `claims`, `claim_sources`, `contradictions`, `timeline_events`, `visitor_interpretations`, `activity_logs`.
2. [`002_rls_and_storage.sql`](supabase/migrations/002_rls_and_storage.sql): Strict Row-Level Security policies enforcing curator/contributor/visitor visibility boundaries and storage buckets (`exhibition-covers`, `exhibition-evidence`).
3. [`003_schema_grants.sql`](supabase/migrations/003_schema_grants.sql): Explicit schema/table grants (`authenticated`, `anon`, `service_role`) and automatic profile triggers.
4. [`004_ai_phase3.sql`](supabase/migrations/004_ai_phase3.sql): Phase 3 AI persistence (`ai_analysis_jobs`, `audio_transcripts`, `evidence_observations`, `generated_narratives`, `memory_evolution_reports`, `exhibition_embeddings` via `pgvector`, `ai_usage_records`) plus SQL similarity match helper.

---

## Generative AI Pipeline

All AI execution is isolated strictly on the FastAPI server (`backend/app/ai/`):

1. **Sanitization (`sanitizer.py`)**: Wraps contributor text/documents as untrusted `<untrusted_source>` blocks and verifies every emitted citation ID against the authorized exhibition database records.
2. **Claim & Contradiction Engine (`pipeline.py`, `prompts.py`)**: Extracts structured claims, entities, and verbatim `claim_sources`, classifying pairwise comparisons across `agreement`, `contradiction`, `partial_agreement`, `unrelated`, and `insufficient_evidence`.
3. **Multimodal & Audio Processing**: Analyzes uploaded images/PDFs into separated `visible_observations` vs. `ai_interpretations`, and transcribes `.wav`/`.mp3`/audio files into timestamped `segments` + `key_details`.
4. **Curator Approval Gate**: Draft AI outputs default to `review_status = 'pending'` and remain hidden from public visitors until explicitly approved by an exhibition curator via `/dashboard`.
5. **Semantic RAG Search (`rag.py`)**: Embeds approved sources (`gemini-embedding-001`, `1536` dimensions) filtered strictly by caller access scope and returns cited answers or explicit insufficient-evidence notices.

---

## Local Setup Instructions

### Prerequisites
- Node.js `>= 20` and `npm`
- Python `>= 3.12`
- A Supabase project + Gemini API key (or OpenAI key)

### 1. Clone & Configure Environment Variables

```bash
git clone <your-repository-url>
cd TheUnreliableMuseum
cp .env.example .env.local
cp backend/.env.example backend/.env
```

Fill in `.env.local` (frontend public keys only — **never** put `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` here):
- `NEXT_PUBLIC_SITE_URL=http://localhost:3000`
- `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000`
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Fill in `backend/.env` (server-side only):
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`
- `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash`

### 2. Apply Supabase SQL Migrations

Execute the files in `supabase/migrations/` in numerical order inside the Supabase SQL Editor (`001` -> `002` -> `003` -> `004`).

### 3. Run the FastAPI Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Swagger API documentation is available at `http://localhost:8000/docs`.

### 4. Run the Next.js Frontend

```bash
npm ci
npm run dev
```

Visit `http://localhost:3000` (or `http://localhost:3000/museum` for the 3D Virtual Museum).

---

## Production Deployment (Vercel + Render + Supabase)

Deployment configuration files included:
- [`vercel.json`](vercel.json) — Frontend build configuration
- [`render.yaml`](render.yaml) — Render Web Service blueprint for FastAPI

### Step 1: Deploy Backend to Render
1. Connect your GitHub repository in Render using [`render.yaml`](render.yaml) (`rootDir: backend`).
2. Set secret environment variables in Render Dashboard (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `GEMINI_API_KEY`).
3. Set `CORS_ORIGINS` to your eventual Vercel domain(s), e.g.:
   `https://your-app.vercel.app,https://your-custom-domain.com`
4. Verify health check at `https://<render-service>.onrender.com/api/v1/health`.

### Step 2: Deploy Frontend to Vercel
1. Import the repository root in Vercel (`framework: nextjs`).
2. Set Vercel Environment Variables:
   - `NEXT_PUBLIC_SITE_URL=https://your-app.vercel.app`
   - `NEXT_PUBLIC_API_BASE_URL=https://<render-service>.onrender.com`
   - `NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>`
   - Optional footer links: `NEXT_PUBLIC_GITHUB_URL`, `NEXT_PUBLIC_SOCIAL_X_URL`, `NEXT_PUBLIC_SOCIAL_INSTAGRAM_URL`

### Step 3: Update Supabase Auth Redirect URLs
In **Supabase Dashboard -> Authentication -> URL Configuration**:
- Set **Site URL** to `https://your-app.vercel.app`
- Add **Redirect URLs**:
  - `https://your-app.vercel.app/auth/callback`
  - `https://your-app.vercel.app/auth/reset-password`

*(Optional features)*:
- Set `AI_ENABLE_IMAGE_GENERATION=true` and verify `GEMINI_IMAGE_MODEL` / `OPENAI_IMAGE_MODEL` quota if you want generated AI visual reconstruction imagery in Parallel Realities.
- Configure OAuth Google client credentials under Supabase Auth Providers to enable "Continue with Google".

---

## Screenshots

- **Homepage Split-Screen Hero & 3D Evidence Network:** [`docs/screenshots/landing-hero.png`](docs/screenshots/landing-hero.png)
- **Interactive AI Product Demo:** [`docs/screenshots/interactive-demo.png`](docs/screenshots/interactive-demo.png)
- **7-Step Investigation Studio:** [`docs/screenshots/investigation-studio.png`](docs/screenshots/investigation-studio.png)
- **Application Dashboard & AI Analysis Studio:** [`docs/screenshots/dashboard-workspace.png`](docs/screenshots/dashboard-workspace.png)
- **Case Analysis Workspace (`The Last Encore`):** [`docs/screenshots/ai-analysis-workspace.png`](docs/screenshots/ai-analysis-workspace.png)
- **Custom 404 Page:** [`docs/screenshots/custom-404.png`](docs/screenshots/custom-404.png)

---

## Testing & Verification Commands

```bash
# Backend unit & permission-gating suite
backend\.venv\Scripts\python.exe -m pytest -c backend\pytest.ini backend\tests -v

# Frontend linting & production Next.js compilation
npm run lint
npm run build
```
