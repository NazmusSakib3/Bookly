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

Channel adapters live under `src/lib/channels/`. The agent never talks to WhatsApp/HTTP directly — swap in `whatsapp.stub.ts` later for Meta Cloud API / Twilio.

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- PostgreSQL + Prisma
- Auth.js (admin credentials)
- Vercel AI SDK + OpenAI (optional; demo keyword bot if no key)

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

## Case study notes

| Decision | Why |
|----------|-----|
| Tool-calling agent | Availability must come from the DB, not the model |
| Channel adapter | Same agent for web now and WhatsApp later |
| Human handoff | Real ops path when confidence/policy fails |
| Conflict check | Prevent double-booking the same staff |

## Out of scope (MVP)

- Real WhatsApp Business API
- Payments / multi-tenant SaaS billing
- Healthcare compliance

## Deploy (Vercel)

1. Create a Neon/Supabase Postgres database.
2. Import the repo in Vercel; set `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `OPENAI_API_KEY`.
3. Run `npx prisma db push` and `npm run db:seed` against production.
4. Open `/chat`.
