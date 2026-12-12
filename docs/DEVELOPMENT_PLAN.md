# The Unreliable Museum — Development Plan

## Phase 1: Frontend Foundation & Interactive Design System (Current Phase)

### Objectives
Establish a studio-grade, museum-quality Next.js App Router frontend with an original dark obsidian & violet visual identity, interactive 3D hero sculpture, smooth scroll choreography, and clearly labeled fictional exhibition data for review prior to backend/AI integration.

### Architecture
- **Framework**: Next.js (App Router), TypeScript, Tailwind CSS v4
- **3D & Shaders**: Three.js, `@react-three/fiber`, `@react-three/drei`
- **Motion**: GSAP + ScrollTrigger, Lenis smooth scroll, Framer Motion
- **Graph Visualization**: `@xyflow/react` (React Flow)
- **Icons**: `lucide-react`

### Design System
- Primary Background: `#0C0B12`
- Secondary Background: `#1A1725`
- Primary Accent: `#7960D9`
- Secondary Accent: `#B8A7FF`
- Primary Text: `#F2F0F7`
- Muted Text: `#9692A4`
- Typography: `Geist` (UI & Editorial Display) + `IBM Plex Mono` (Archival Metadata)

### Phase 1 Deliverables
1. Global design tokens, typography setup, and Lenis smooth-scroll provider.
2. Persistent minimal studio navigation (`Explore`, `Collections`, `How It Works`, `Create Exhibit`, `Sign In`) + mobile drawer.
3. Interactive 3D fragmented obsidian/glass hero sculpture with procedural environment reflections, cursor-responsive damping, floating shards, and subtle violet atmospheric particles.
4. Complete landing page:
   - Hero section (`Reality is remembered differently.`)
   - Featured Exhibitions (`The Last Encore`, `Platform at Midnight`, `The Missing Finish Line`)
   - Interactive Contradiction Demonstration (live perspective switcher + source testimony inspection)
   - Scroll-driven How It Works sequence
   - Minimal studio footer
5. Collections catalog (`/collections`) and Explore curation view (`/explore`).
6. Exhibition Detail page (`/exhibitions/[slug]`) featuring Parallel Realities split view, interactive React Flow Contradiction Graph, Fragmented Timeline, and Evidence / Memory Echoes / Visitor Verdict previews.
7. Functional `/create` and `/sign-in` Phase 1 preview pages.

---

## Upcoming Phases (Pending Phase 1 Design Review)
- **Phase 2**: FastAPI backend, Supabase PostgreSQL + `pgvector` schema, Supabase Auth & Storage, Exhibition Studio persistence.
- **Phase 3**: Generative AI Contradiction Engine (LLM structured claim extraction, multimodal evidence inspection, audio transcription, semantic embeddings, source-grounded retrieval).
- **Phase 4**: Full Visitor Verdict persistence, Memory Evolution diffing, and optional 3D Virtual Museum gallery.
