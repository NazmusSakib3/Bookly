# Bookly — AI Booking Agent

Portfolio MVP: an AI booking agent for local businesses (demo salon **Northshore Cuts**). Customers chat in a WhatsApp-style web UI; the agent uses tools to check real availability and create bookings. Staff get a calendar and handoff inbox.

> **CV line:** Bookly — AI booking agent for local businesses. Tool-calling agent, Postgres calendar with conflict prevention, staff handoff, channel-agnostic messaging (web now, WhatsApp-ready adapter).

**Live demo:** [https://bookly-one-xi.vercel.app](https://bookly-one-xi.vercel.app) · **Walkthrough video:** [docs/demo/bookly-demo.mp4](docs/demo/bookly-demo.mp4) · [stream on site](https://bookly-one-xi.vercel.app/bookly-demo.mp4)

![Bookly landing](docs/demo/preview-wide.png)

<video src="docs/demo/bookly-demo.mp4" controls width="720" poster="docs/demo/preview-wide.png">
  <a href="docs/demo/bookly-demo.mp4">Download the Bookly demo video</a>
</video>

Demo covers: landing → AI chat booking → confirmation card → admin week calendar → services/staff CRUD.

## Architecture

```
Customer WebChat → /api/chat → Booking Agent (AI SDK + tools)
                                      ↓
                         Postgres (services, staff, bookings)
                                      ↓
                         Staff admin + handoff inbox
```

Channel adapters live under `src/lib/channels/`. The agent never talks to WhatsApp/HTTP directly — web chat today, Twilio WhatsApp (sandbox or prod) via `/api/whatsapp/webhook`.

## Stack

- Next.js (App Router) + TypeScript + Tailwind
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
# set AUTH_SECRET and optionally OPENAI_API_KEY
```

### 3. Migrate + seed

```bash
npm install
npm run db:push
npm run db:constraints   # Postgres EXCLUDE on overlapping staff bookings
npm run db:seed
```

### 4. Run

```bash
npm run dev
```

- Landing: [http://localhost:3000](http://localhost:3000)
- Demo chat: [http://localhost:3000/chat](http://localhost:3000/chat)
- Admin: [http://localhost:3000/admin](http://localhost:3000/admin) — `admin@bookly.demo` / `booklyadmin`

## OpenAI vs demo mode

Set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, default `gpt-4o-mini`) then restart the server. The chat header shows an **AI** badge when the tool-calling agent is live.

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
curl -s http://localhost:3000/api/metrics | jq .rates
# { "escalateRate": 0.06, "autonomousRate": 0.94, "autonomousPct": "94.0%" }
```

Use this for README / interview demos (“~94% autonomous” after a chat session with few handoffs).

## WhatsApp adapter

1. Create a [Twilio](https://www.twilio.com/) account and enable the WhatsApp Sandbox.
2. Set in `.env`:
   - `TWILIO_ACCOUNT_SID`
   - `TWILIO_AUTH_TOKEN`
   - `TWILIO_WHATSAPP_FROM` (e.g. `whatsapp:+14155238886`)
3. Point the sandbox “When a message comes in” webhook to:
   `https://<your-host>/api/whatsapp/webhook`
4. Local dry-run without Twilio credentials still accepts POSTs and logs a `whatsapp_dry_run` send.

Meta Cloud API verify is also supported on `GET` with `WHATSAPP_VERIFY_TOKEN`.

## Case study notes

| Decision | Why |
|----------|-----|
| Tool-calling agent | Availability must come from the DB, not the model |
| DB exclusion constraint | App checks + Postgres `EXCLUDE` close double-book races |
| Channel adapter | Same agent for web and WhatsApp (Twilio send path) |
| Human handoff | Real ops path when confidence/policy fails |
| Structured metrics | Tool latency + escalate/autonomous rate for ops stories |

## Out of scope (MVP)

- Payments / multi-tenant SaaS billing
- Healthcare compliance
- Multi-region WhatsApp templates / official Meta Business verification beyond sandbox

## Deploy (Vercel)

1. Create a Neon/Supabase Postgres database.
2. Import the repo in Vercel; set `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `OPENAI_API_KEY`.
3. Run `npx prisma db push` and `npm run db:seed` against production.
4. Open `/chat`.
