# Bookly — AI Booking Agent

Portfolio MVP: an AI booking agent for local businesses. Demo tenants: salon **Northshore Cuts** and gym **Iron Lane Fitness**. Customers chat in a WhatsApp-style web UI; the agent uses tools to check real availability and create bookings. Staff get a calendar and handoff inbox.

> **CV line:** Bookly — AI booking agent for local businesses. Tool-calling agent, Postgres calendar with conflict prevention, staff handoff, channel-agnostic messaging (web + Twilio WhatsApp).

**Live demo:** [https://bookly-one-xi.vercel.app](https://bookly-one-xi.vercel.app) · **Walkthrough video:** [docs/demo/bookly-demo.mp4](docs/demo/bookly-demo.mp4) · [stream on site](https://bookly-one-xi.vercel.app/bookly-demo.mp4)

![Bookly landing](docs/demo/preview-wide.png)

<video src="docs/demo/bookly-demo.mp4" controls width="720" poster="docs/demo/preview-wide.png">
  <a href="docs/demo/bookly-demo.mp4">Download the Bookly demo video</a>
</video>

Demo covers: landing → salon booking + handoff → gym chat → admin calendar → inbox → gym services (admin `?biz=` switcher).

## Architecture

```mermaid
flowchart LR
  subgraph Channels
    Web["Web chat /chat"]
    WA["WhatsApp webhook\n/api/whatsapp/webhook"]
  end

  subgraph Agent
    API["Inbound handler"]
    LLM["AI SDK streamText\n+ booking tools"]
    Demo["Demo keyword fallback"]
  end

  subgraph Data
    PG[("Postgres\nservices · staff · bookings\nEXCLUDE overlap")]
  end

  subgraph Ops
    Admin["Admin calendar\n+ handoff inbox"]
    Metrics["/api/metrics"]
  end

  Web --> API
  WA --> API
  API --> LLM
  API --> Demo
  LLM --> PG
  Demo --> PG
  LLM -->|escalate| Admin
  Demo -->|escalate| Admin
  LLM --> Metrics
  Admin --> PG
```

Channel adapters live under `src/lib/channels/`. The agent never talks to WhatsApp/HTTP directly — web chat today, Twilio WhatsApp (sandbox or prod) via `/api/whatsapp/webhook`.

## Case study

### Problem

Local businesses still take bookings over WhatsApp/DMs. Availability lives in someone’s head or a spreadsheet, so double-books happen, and there’s no audit trail when a human needs to take over.

### Decisions

| Decision | Why |
|----------|-----|
| Tool-calling agent (not free-form LLM) | Availability must come from the DB; the model never invents slots |
| Postgres `EXCLUDE` on staff time ranges | App checks are fast; the constraint closes check-then-insert races |
| Channel adapter interface | Same agent for web and WhatsApp without rewriting booking logic |
| Human handoff + live inbox badge | Real ops path when the user asks for a person or policy fails |
| Streaming SSE replies | Feels like a messaging app; better first impression on `/chat` |
| Multi-tenant seed (salon + gym) | Proves the domain model isn’t hard-coded to haircuts |

### Tradeoffs

- **Streaming + tools on Hobby Vercel** can still hit duration limits; demo fallback keeps the portfolio link usable.
- **In-process metrics** (`/api/metrics`) reset on cold starts — fine for demos, not a warehouse.
- **Twilio sandbox** proves the send path; production WhatsApp templates / Meta verification are out of scope.
- **Demo admin shares one login** across tenants; switcher is `?biz=` (no per-business RBAC yet).

### What I’d do next

1. Per-business RBAC (not just a demo switcher).
2. Durable metrics (ClickHouse / Axiom) and stricter eval gates.
3. Calendar sync (Google) and deposit payments.
4. Production WhatsApp templates / Meta Business verification beyond sandbox.

## Stack

- Next.js (App Router) + TypeScript + Tailwind (dark/light)
- PostgreSQL + Prisma (**exclusion constraint** on overlapping staff bookings)
- Auth.js (admin credentials)
- Vercel AI SDK + OpenAI / OpenRouter (optional; demo keyword bot if no key)
- Vitest (availability unit tests + book→cancel API e2e)
- Structured JSON metrics (`/api/metrics`) for tool calls, latency, escalate rate

## Quick start

### 1. Start Postgres

```bash
docker compose up -d
```

Or set `DATABASE_URL` to a Neon / hosted Postgres URL.

### 2. Configure env

```bash
cp .env.example .env
# set AUTH_SECRET and optionally OPENROUTER_API_KEY / OPENAI_API_KEY
```

### 3. Migrate + seed

```bash
npm install
npm run db:push
npm run db:constraints   # Postgres EXCLUDE on overlapping staff bookings
npm run db:seed          # Northshore Cuts + Iron Lane Fitness
```

### 4. Run

```bash
npm run dev
```

- Landing: [http://localhost:3000](http://localhost:3000)
- Salon chat: [http://localhost:3000/chat?biz=northshore-cuts](http://localhost:3000/chat?biz=northshore-cuts)
- Gym chat: [http://localhost:3000/chat?biz=iron-lane-fitness](http://localhost:3000/chat?biz=iron-lane-fitness)
- Admin: [http://localhost:3000/admin](http://localhost:3000/admin) — local seed defaults `admin@bookly.demo` / `booklyadmin` (override with `ADMIN_PASSWORD`; required non-default in production seed)

## OpenAI / OpenRouter vs demo mode

Set `OPENROUTER_API_KEY` or `OPENAI_API_KEY` then restart. The chat header shows an **AI** badge when the tool-calling agent is live.

If the key is empty or the API call fails, a keyword **Demo** fallback still lists services, shows slots, books the first slot (`book it`), and escalates on “talk to a person”.

Record a 60–90s walkthrough with [DEMO.md](./DEMO.md) and pin the video on your GitHub repo.

## Tests & evals

```bash
npm test          # vitest: overlap unit tests + /api/bookings book→cancel e2e
npm run eval      # 16 fixed chat scripts (book, escalate, refuse medical, …)
```

## Observability

Agent turns and tools emit structured JSON logs (`tool_call`, `agent_turn`, `escalate`, `booking_conflict`, …).

Live snapshot (process-local; resets on restart):

```bash
# Requires an authenticated admin session cookie
curl -s http://localhost:3000/api/metrics | jq .rates
```

## WhatsApp adapter

1. Create a [Twilio](https://www.twilio.com/) account and enable the WhatsApp Sandbox.
2. Set in `.env`:
   - `TWILIO_ACCOUNT_SID`
   - `TWILIO_AUTH_TOKEN`
   - `TWILIO_WHATSAPP_FROM` (e.g. `whatsapp:+14155238886`)
3. Point the sandbox “When a message comes in” webhook to:
   `https://<your-host>/api/whatsapp/webhook`
4. Twilio form POSTs **require** a valid `X-Twilio-Signature`. JSON stub POSTs are allowed only in development/test, or when `WHATSAPP_ALLOW_JSON_STUB=true`.
5. Set `BOOKLY_API_TOKEN` on Vercel so `/api/bookings` is not public.

Meta Cloud API verify is also supported on `GET` with `WHATSAPP_VERIFY_TOKEN`.

## Out of scope (MVP)

- Payments / multi-tenant SaaS billing
- Healthcare compliance
- Multi-region WhatsApp templates / official Meta Business verification beyond sandbox

## Deploy (Vercel)

1. Create a Neon/Supabase Postgres database.
2. Import the repo in Vercel; set `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `OPENROUTER_API_KEY` (or `OPENAI_API_KEY`).
3. Run `npx prisma db push`, `npm run db:constraints`, and `npm run db:seed` against production.
4. Open `/` and try both business demos.
