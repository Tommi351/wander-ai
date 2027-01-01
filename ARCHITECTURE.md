# 🏛️ WanderAI — System Architecture & Engineering Trade-Offs

This document details the multi-agent orchestration, dual-track execution pipeline, concurrency controls, and security boundaries behind **WanderAI**. It is designed to explain *why* specific architectural trade-offs were chosen to keep an AI-and-API-heavy travel platform fast, fault-tolerant, and consistent.

---

## 1. Multi-Agent Pipeline (`Planner AI` → `Generator AI` → `Modifier AI`)

Rather than relying on a single monolithic prompt to parse constraints, generate multi-day JSON, call external APIs, and apply conversational edits, WanderAI separates responsibilities across **three specialized AI agents**:

```text
[User Prompt] ──► (1) PLANNER AI ──► Structured Trip Spec / Constraints
                                           │
                                           ▼
                  (2) GENERATOR AI (Track A) ──► Canonical Blueprint (~1.6s)
                                           │
                                           ├──► Track B Hydration (Live APIs)
                                           └──► TripVersion Snapshot v1
                                           │
[Follow-up Edit] ─► (3) MODIFIER AI ───────► Scoped Patch + TripVersion v2..vN
```

### Agent Responsibilities & Trade-Offs
1. **Planner AI (Intent & Constraint Extraction):**
   * **Role:** Converts ambiguous user requests into a validated planning specification (dates, budget tier, party size, pace, origin/destination).
   * **Trade-Off:** Adds a fast lightweight preprocessing step in exchange for deterministic downstream inputs, preventing hallucinated dates or missing guest counts in travel API calls.
2. **Generator AI (Track A Canonical Blueprinting):**
   * **Role:** Produces a complete `CanonicalItinerarySchema` skeleton in **~1.6 seconds** with deterministic `itemId`s across flights, hotels, and activities.
   * **Trade-Off:** Prioritizes immediate structural clarity and canonical ID stability so background hydration and UI rendering never collide.
3. **Modifier AI + Git-Like `TripVersion` Snapshots:**
   * **Role:** Applies conversational refinements (e.g., swapping an activity, adjusting hotel budgets, adding a day) as **scoped mutations** rather than full regenerations.
   * **State & Booking Preservation:** Re-validates every mutated payload via `CanonicalItinerarySchema.parse(...)`, preserves untouched days, canonical `itemId`s, and user `isBooked` / `confirmationNumber` states, and writes an immutable **`TripVersion`** snapshot for instant diff previews and rollbacks.

---

## 2. High-Level Data Flow: Dual-Track Processing

Traditional AI travel planners execute LLM generation and external API lookups sequentially inside a single HTTP request, causing **15–30 second latency**, serverless function timeouts, and cascading provider failures.

WanderAI decouples **probabilistic planning** from **deterministic data hydration**:

```text
┌───────────────────────────────────────────────────────────┐
│ TRACK A: Probabilistic AI Blueprinting (~1.6s)            │
│ • Planner AI + Generator AI -> CanonicalItinerarySchema   │
│ • Assigns deterministic itemIds & persists TripVersion v1 │
└────────────────────────┬──────────────────────────────────┘
                         │ (Immediate Interactive UI Render)
                         ▼
┌───────────────────────────────────────────────────────────┐
│ TRACK B: Deterministic Background Hydration               │
│ • Duffel (Flights) | Booking.com / SearchApi | Foursquare │
│ • Bulkhead Execution (CHUNK_SIZE = 3) + Backoff + Jitter  │
│ • Merges live pricing/links by canonical itemId           │
└───────────────────────────────────────────────────────────┘
```

### Why This Trade-Off Works
* **Perceived Latency Drops From ~25s to ~1.6s:** Users immediately interact with a structured itinerary and Mapbox pins while live pricing hydrates asynchronously.
* **Canonical Item ID Preservation:** Because Track A assigns deterministic `itemId` values before Track B runs, background enrichment updates existing cards in place without clobbering manual edits or booking toggles.

---

## 3. AI Orchestration & Resilience (`lib/ai/`)

### Closed-Loop Registry Gating (`itineraryAgent.ts`)
* **Problem:** Standard tool-calling agents often re-invoke tools they have already executed, burning tokens and risking infinite loops.
* **Solution:** On every turn, the agent evaluates completed tool state and dynamically prunes satisfied tools from the OpenAI tool catalog—enforcing forward progress until the canonical itinerary contract is fulfilled.

### Bulkhead Isolation & Retry Strategy (`toolExecutor.ts`)
* **Problem:** Firing 12+ external API requests simultaneously triggers upstream `429 Too Many Requests` errors that cascade across the entire trip.
* **Solution:** External provider calls are partitioned into isolated chunks (`CHUNK_SIZE = 3`) with exponential backoff and randomized jitter. If one provider fails or times out, the remaining items still hydrate cleanly without crashing the workflow.

### Adapter Pattern for Live Providers (`lib/travel/adapters/`)
* External integrations (**Duffel**, **Booking.com / SearchApi.io**, **Foursquare**) sit behind normalized adapter boundaries that map raw provider payloads into WanderAI's canonical `FlightItem`, `HotelItem`, and `ActivityItem` contracts—isolating third-party API schema changes from core UI and business logic.

---

## 4. Data Integrity, Concurrency & State Management

### Backward-Compatible JSON Schema Contracts (`lib/validations.ts`)
* Trip itineraries are stored in Neon PostgreSQL and validated at every boundary using **Zod** (`CanonicalItinerarySchema`).
* Extending `BaseItemSchema` with `isBooked: z.boolean().default(false)` and `confirmationNumber: z.string().nullable().default(null)` allowed rolling out booking tracking across existing production records with **zero breaking database migrations**.

### Optimistic Concurrency Control (`lib/actions/booking.action.ts`)
* **Problem:** When a user rapidly clicks "Mark Booked" on multiple cards in split-screen view, concurrent Server Actions can read stale itinerary JSON and overwrite each other's updates ("lost update" race condition).
* **Solution:** `updateItemBookingAction` implements an **`updatedAt` optimistic concurrency retry loop**:
  1. Reads the current `Trip` record and its `updatedAt` timestamp.
  2. Applies the scoped mutation (`dayNumber` + `itemId`), preserving existing `confirmationNumber` values when omitted during simple toggle clicks.
  3. Validates the resulting payload via `CanonicalItinerarySchema.parse(...)` before committing.
  4. Uses a conditional `updateMany` matching both `id` and the expected `updatedAt` timestamp—automatically retrying on conflict so rapid clicks never clobber sibling updates.

### Version History Restoration (`TripVersion`)
* Restoring an earlier `TripVersion` snapshot re-validates against `CanonicalItinerarySchema` and synchronizes cleanly with React's `useOptimistic` card states (`FlightCard`, `HotelCard`, `ActivityCard`).

---

## 5. Security Boundaries (`lib/travel/booking-links.ts` & Server Actions)

* **Zero-Trust IDOR Prevention:** Every Server Action calls Clerk's `requireUser()` and scopes database queries strictly by `userId`, ensuring users can never read or mutate another tenant's trips.
* **Strict Deep-Link Sanitization (`resolveItemBookingUrl`):**
  * Validates `https:` protocol before rendering external booking links.
  * Verifies exact hostnames (`booking.com` or `*.booking.com`) before attaching provider badges or appending `checkin`, `checkout`, and `group_adults` query parameters.
  * Replaces naive substring airline matching (which caused false positives like `"ryanair".includes("ana")`) with exact dictionary lookups and pre-filled **Google Flights** / **Google Maps** search fallbacks.
