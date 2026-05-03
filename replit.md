# Resolve Bridge

## Overview

Resolve Bridge is an AI Copilot web interface for DaVinci Resolve. It provides a dashboard where users can browse, search, and execute pre-defined scripts/commands that communicate with a local DaVinci Resolve instance via a bridge connection. The app supports multiple DaVinci Resolve contexts (Fusion, Color, Edit, Fairlight/Audio) and features a "Magic Bar" for natural language AI-powered command generation using YOLO-based object detection and masking.

The project follows a full-stack TypeScript architecture with a React frontend, Express backend, and PostgreSQL database.

## Recent Changes (May 3 2026 — latest)
- Added Blender integration as a 5th context alongside Fusion/Color/Edit/Audio:
  - "Blender" tab added to dashboard context switcher (Box icon)
  - 8 Blender scripts seeded: Add Cube, Add Sphere, Add 3D Text, Metallic Material, Neon Glow Material, 3-Point Light Rig, Render Scene, Clear Scene
  - Magic Bar Claude AI fully Blender-aware: when in Blender context, Claude uses a separate Blender-specific system prompt with all `blender_*` intents (blender_add_mesh, blender_add_text, blender_set_material, blender_add_light_rig, blender_render, etc.)
  - New `GET /api/blender/state` route proxies to bridge's `/blender/state` (which proxies to blender_server.py on port 5051)
  - `local_bridge.py` extended: `/blender/state` and `/blender/execute` proxy routes (forward to port 5051)
  - New `attached_assets/blender_server.py`: run inside Blender's Scripting panel — starts Flask server on port 5051, exposes all Blender `bpy` operations, thread-safe via `bpy.app.timers`; runs in DEMO mode if `bpy` not available
  - Bridge execute route detects `blender_*` intents and routes them to `/blender/execute` on the bridge

## Previous Changes (May 3 2026)
- Wired up Magic Bar AI backend via Anthropic (Claude Haiku):
  - New `POST /api/ai/magic-bar` route in `server/routes.ts` — takes free-text prompt + active context, returns structured `{ intent, params, explanation }` via Claude Haiku (no API key needed, uses Replit AI Integrations billed to credits)
  - Claude system prompt maps natural language to all supported Resolve intents (mask_blur, beauty_mode, apply_look, switch_page, render, etc.)
  - Graceful fallback to `yolo_world` if Claude is unavailable
  - LiveCommandBar in `dashboard.tsx` now two-phase: "thinking" (purple border) → "executing" (green border); shows Claude's explanation below the input after each command
  - "Claude AI" badge visible on the Live Command card
  - Anthropic SDK installed via `@anthropic-ai/sdk`, integration scaffolding in `server/replit_integrations/`

## Previous Changes (May 3 2026)
- Fixed all nav/page oversights from the Apex UI overhaul:
  - GitHub Skills nav entry restored to sidebar (was dropped during UI rebuild)
  - Analytics page now live: real command history stats, success rate, most-used scripts bar chart, recent activity feed
  - Settings page now live: bridge URL input with Save & Connect, default context picker, GitHub webhook URL with copy button, bridge script quick-start guide
- Extended `local_bridge.py` with all missing endpoints:
  - `GET /resolve/state` — returns live project/timeline state for Resolve Ops
  - `POST /face-swap/trigger` — fires FaceFusion headless job
  - New `/execute` intents: `switch_page`, `go_to_start`, `go_to_end`, `render_current_timeline`, `get_project_info`
- Bridge URL sync: Settings page saves to both localStorage (Zustand) and DB on "Save & Connect"

## Previous Changes (May 3 2026 — earlier)
- Added full AI Pipeline system integrated from Python pipeline modules
- New `pipeline_jobs` and `pipeline_events` DB tables for job tracking
- New `/pipeline` page with Remotion render trigger, file watcher control, job queue, and event log
- New API routes: `/api/pipeline/jobs`, `/api/pipeline/trigger`, `/api/pipeline/watcher/*`, `/api/pipeline/sync/:id`
- Extended `local_bridge.py` with pipeline endpoints: `/pipeline/trigger`, `/pipeline/jobs`, `/pipeline/watcher/*`
- Pipeline runs in background thread on local machine; web app polls for status updates
- Pipeline flow: Remotion render → AI watcher → Claude Vision frame analysis → color grade → Resolve import

## Previous Changes (Feb 10 2026)
- Converted from mockup to full-stack application
- Created PostgreSQL database with tables: scripts, command_history, bridge_settings
- Implemented server/db.ts, server/storage.ts (DatabaseStorage), server/seed.ts
- Built REST API routes for scripts CRUD, command history, and bridge settings
- Frontend now fetches scripts from database (CommandPalette, ScriptLibrary)
- Command execution logs saved to database history
- 16 default scripts seeded across Fusion, Color, Edit, and Audio contexts

## Marketing Pages (May 3 2026)
- `/landing` — full marketing landing page: hero with demo mockup, stats bar, 6-feature grid, how-it-works steps, pricing cards, FAQ accordion, final CTA, footer. No app shell (standalone layout).
- `/pricing` — standalone pricing page: 3-tier cards (Starter $29, Pro $79, Studio $199) with yearly pricing, full feature comparison table, add-ons section, pricing FAQ, CTA. No app shell.
- `App.tsx` updated: detects `/landing` and `/pricing` routes and renders them without CommandRail/TopBar/InspectorPanel.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript, bundled via Vite
- **Routing**: Wouter (lightweight client-side router)
- **State Management**: Zustand for bridge connection state (`bridge-store.ts`), TanStack React Query for server state
- **UI Components**: shadcn/ui (new-york style) built on Radix UI primitives
- **Styling**: Tailwind CSS v4 with CSS variables for theming, dark mode by default (professional video tool aesthetic)
- **Animations**: Framer Motion for UI transitions
- **Fonts**: Inter (sans-serif) and JetBrains Mono (monospace for console/code)
- **Entry point**: `client/src/main.tsx`, single-page app with Dashboard as the main route
- **Path aliases**: `@/*` maps to `client/src/*`, `@shared/*` maps to `shared/*`

### Backend Architecture
- **Framework**: Express 5 on Node.js with TypeScript (via tsx)
- **HTTP Server**: Node's `createServer` wrapping Express
- **API Design**: RESTful JSON API under `/api/*` prefix
- **Key API Routes**:
  - `GET/POST /api/scripts` — CRUD for automation scripts (with search and context filtering)
  - `PATCH/DELETE /api/scripts/:id` — Update/delete scripts
  - `POST /api/scripts/:id/favorite` — Toggle favorites
  - `GET/POST /api/history` — Command execution history
  - `GET/PATCH /api/settings` — Bridge connection settings
- **Development**: Vite dev server middleware with HMR for frontend, tsx for backend hot-reload
- **Production**: Client built to `dist/public`, server bundled via esbuild to `dist/index.cjs`
- **Database seeding**: `server/seed.ts` populates default scripts on first run

### Data Storage
- **Database**: PostgreSQL via `DATABASE_URL` environment variable
- **ORM**: Drizzle ORM with `drizzle-zod` for schema validation
- **Schema** (in `shared/schema.ts`):
  - `scripts` — Stores automation script definitions (name, intent, category, context, params, icon, color, favorite status, sort order)
  - `command_history` — Logs executed commands with intent, params, status, and timestamps
  - `bridge_settings` — Stores bridge URL and default context (singleton row)
  - `pipeline_jobs` — Tracks AI pipeline render jobs (title, composition, status, progress, videoUrl, error)
  - `pipeline_events` — Per-job event log mirroring the Python DAG event system (type, step, tool, input, output)
- **Migrations**: Managed via `drizzle-kit push` (schema push approach, not migration files)
- **Session storage**: `connect-pg-simple` is available as a dependency for PostgreSQL-backed sessions

### Bridge Communication Pattern
- The frontend maintains a Zustand store (`bridge-store.ts`) that tracks bridge URL, connection status, and active DaVinci Resolve context
- Commands are dispatched as intents (e.g., `mask_blur`, `master_track`, `yolo_world`) with parameters
- The bridge URL points to a local Python Flask server running on the user's machine that interfaces with DaVinci Resolve's scripting API
- Command execution results are logged to both the in-memory console and the database history

### Build System
- **Development**: `npm run dev` starts tsx watching `server/index.ts`, which sets up Vite middleware for frontend HMR
- **Production build**: `npm run build` runs `script/build.ts` which builds the client with Vite and the server with esbuild, bundling key dependencies to reduce cold start times
- **Type checking**: `npm run check` runs TypeScript compiler in `noEmit` mode

## External Dependencies

### Database
- **PostgreSQL** — Required, connection via `DATABASE_URL` environment variable. Used for all persistent data (scripts, command history, settings).

### Key NPM Packages
- **drizzle-orm** + **drizzle-kit** — Database ORM and schema management
- **express** v5 — HTTP server framework
- **@tanstack/react-query** — Server state management
- **zustand** — Client-side state management
- **framer-motion** — Animations
- **wouter** — Client-side routing
- **zod** + **drizzle-zod** — Runtime validation
- **shadcn/ui** components (Radix UI primitives) — Full component library
- **date-fns** — Date formatting
- **connect-pg-simple** — PostgreSQL session store (available but session auth not fully implemented)

### External Integrations
- **DaVinci Resolve Scripting API** — Connected via a local Python Flask bridge server (not part of this codebase, but reference scripts are in `attached_assets/`). The bridge translates web API intents into DaVinci Resolve scripting commands.
- **YOLO/Ultralytics** — AI object detection and masking referenced in attached Python scripts for the local bridge component. Not run on the web server itself.

### Replit-Specific
- `@replit/vite-plugin-runtime-error-modal` — Error overlay in development
- `@replit/vite-plugin-cartographer` and `@replit/vite-plugin-dev-banner` — Development tooling (conditionally loaded)
- Custom `vite-plugin-meta-images` — Updates OpenGraph meta tags with deployment URL