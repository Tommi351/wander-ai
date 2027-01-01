# ✈️ WanderAI — Multi-Agent AI Travel Architect & Fault-Tolerant Booking Engine

**WanderAI** is an end-to-end, AI-powered travel planning and booking platform built with **Next.js (App Router)**, **TypeScript**, **PostgreSQL (Neon)**, **Prisma**, **OpenAI**, and **Mapbox GL**. Instead of relying on a single monolithic "God prompt" that suffers from serverless timeouts, hallucinated prices, and brittle state, WanderAI uses a **Specialized Multi-Agent Pipeline** paired with **Dual-Track Processing** to generate structured itineraries in ~1.6 seconds while hydrating live flight, hotel, and venue data asynchronously in the background.

---

## 🏗️ System Architecture & Engineering Highlights

### 1. Multi-Agent Pipeline (`Planner AI` → `Generator AI` → `Modifier AI`)
* **Planner AI (Intent & Constraint Extraction):** Parses open-ended natural-language user requests (dates, budget tier, party size, pace, origin/destination) into a structured, validated planning specification before generation begins.
* **Generator AI — Track A (`~1.6s` Canonical Blueprinting):** Synthesizes the structured spec into a schema-validated `CanonicalItinerarySchema` skeleton immediately, assigning deterministic `itemId`s across flights, accommodations, and activities.
* **Modifier AI + Git-Like `TripVersion` Snapshots:** Handles conversational itinerary refinements as **scoped mutations** rather than full regenerations—preserving untouched days, canonical `itemId`s, and user booking states while recording immutable `TripVersion` snapshots (`v1`, `v2`, `vN`) for instant previews and rollbacks.

### 2. Dual-Track Processing (`Track A` + `Track B`)
* **Track A — Probabilistic AI Blueprinting (`~1.6s`):** Delivers an interactive itinerary and Mapbox visualization immediately without waiting 20+ seconds on third-party travel APIs.
* **Track B — Deterministic Background Hydration:** Enriches canonical item IDs asynchronously with live flight offers (**Duffel**), accommodation rates (**Booking.com / SearchApi.io**), and venue metadata (**Foursquare**), preserving manual user edits across updates.

### 3. AI Orchestration & Resilience Patterns
* **Closed-Loop Registry Gating (`itineraryAgent.ts`):** Dynamically prunes already-completed tools from OpenAI's function catalog on every turn, preventing duplicate API calls, infinite tool loops, and wasted token spend.
* **Bulkhead Isolation (`toolExecutor.ts`):** Executes external provider calls in controlled chunks (`CHUNK_SIZE = 3`) with exponential backoff, jitter, and graceful partial-failure handling so a single rate limit (`429`) never cascades across the pipeline.

### 4. Context-Aware Booking Link Engine (`lib/travel/booking-links.ts`)
* **Discriminated Union Routing:** `resolveItemBookingUrl` narrows across `flight`, `accommodation`, and `activity` item types to generate accurate deep links.
* **Security & Host Hardening:** Enforces strict `https:` protocol validation and verified host checks (`booking.com` / `*.booking.com`) before attaching Booking.com labels or appending `checkin`, `checkout`, and `group_adults` query parameters.
* **Exact Airline Dictionary Matching & Smart Fallbacks:** Eliminates substring false-positives (e.g., `"ryanair".includes("ana")`) via exact IATA/airline dictionary lookups and provides pre-filled **Google Flights** and **Google Maps** search fallbacks when direct deep links are unavailable.

### 5. User-Scoped Booking Persistence & Concurrency Control (`lib/actions/booking.action.ts`)
* **Zero-Trust IDOR Protection:** `updateItemBookingAction` validates inputs via `UpdateItemBookingSchema` (Zod), enforces server-side ownership via Clerk (`requireUser()`), and re-validates post-mutation JSON against `CanonicalItinerarySchema` before writing to Neon PostgreSQL.
* **Optimistic Concurrency & Data Integrity:** Scopes updates by `dayNumber + itemId`, preserves existing `confirmationNumber` values when omitted during card toggles, and implements an `updatedAt` optimistic concurrency retry loop to prevent rapid simultaneous clicks from overwriting one another.

### 6. Optimistic Split-Screen UI & Progress Tracking
* **Instant Feedback (`useOptimistic` + `useTransition`):** `FlightCard`, `HotelCard`, and `ActivityCard` update booking states immediately on click, roll back cleanly on network errors, and stay synchronized across `TripVersion` restores.
* **Live Trip Progress & Interactive Mapping:** Features a live `X / Y Booked` counter in `StickyDashboardHeader`, interactive **Mapbox GL** route/pin visualization, UTC-safe date formatting (`TripCard`), and backward-compatible Zod schema defaults (`isBooked`, `confirmationNumber`) requiring zero breaking migrations.

---

## 🛠️ Tech Stack

* **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, Shadcn UI, Mapbox GL JS
* **Backend & Database:** Next.js Server Actions, Neon Serverless PostgreSQL, Prisma ORM, Zod
* **AI & External Providers:** OpenAI API (Multi-Agent Structured Outputs & Tool Calling), Duffel Flights API, Booking.com / SearchApi.io, Foursquare Places API
* **Auth & Validation:** Clerk Authentication, End-to-End Zod Schemas

---

## 🚀 Getting Started

### 1. Clone & Install
```bash
git clone https://github.com
cd wanderai
npm install
```

### 2. Environment Variables
Create a `.env` file in the root directory:
```env
DATABASE_URL="postgresql://..."
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_..."
CLERK_SECRET_KEY="sk_..."
OPENAI_API_KEY="sk-..."
DUFFEL_ACCESS_TOKEN="duffel_..."
SEARCHAPI_API_KEY="..."
FOURSQUARE_API_KEY="fsq_..."
NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN="pk...."
```

### 3. Database Setup & Run
```bash
npx prisma generate
npx prisma db push
npm run dev
```

---

## 📂 Key Project Structure

```text
├── app/                     # Next.js App Router pages, layouts & split-screen workspace
├── components/
│   ├── itinerary/           # FlightCard, HotelCard, ActivityCard (useOptimistic booking toggles)
│   ├── dashboard/           # StickyDashboardHeader (X/Y Booked counter), TripCard
│   └── map/                 # Interactive Mapbox GL itinerary visualizer
├── lib/
│   ├── actions/             # User-scoped Server Actions (booking.action.ts with concurrency retry)
│   ├── ai/                  # Multi-agent orchestration (Planner, Generator, Modifier) & bulkhead toolExecutor.ts
│   ├── mappers/             # Canonical LLM-to-DB item mappers (itinerary.mapper.ts)
│   ├── travel/
│   │   ├── adapters/        # Duffel, Booking.com / SearchApi.io, and Foursquare adapters
│   │   └── booking-links.ts # Context-aware URL resolver & host sanitizer
│   └── validations.ts       # Backward-compatible Zod schemas (CanonicalItinerarySchema)
└── prisma/                  # Neon PostgreSQL schema (Trip, TripVersion, User)
```

---

## 📌 Engineering Takeaways

1. **Specialize AI Agents Instead of Using a Monolithic "God Prompt":** Separating intent extraction (`Planner`), initial creation (`Generator`), and scoped edits (`Modifier` + `TripVersion`) eliminates context bloat and protects user-booked items during refinements.
2. **Decouple Probabilistic AI From Deterministic APIs:** Separating creative itinerary generation from live pricing hydration turns a fragile 25-second request into a snappy, fault-tolerant workflow.
3. **Treat JSON Columns Like Strict Database Contracts:** Re-validating mutated JSON payloads against `CanonicalItinerarySchema` before every PostgreSQL write—paired with `updatedAt` concurrency retries—prevents silent data corruption from rapid UI toggles.
