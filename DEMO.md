# Bookly demo

Checked-in walkthrough: [`docs/demo/bookly-demo.mp4`](./docs/demo/bookly-demo.mp4)  
Also live at: https://bookly-one-xi.vercel.app/bookly-demo.mp4

Recaptured from production with the live OpenRouter AI agent (landing → services chat → booking confirmation → week calendar → services/staff CRUD).

---

## Optional: narrated Loom / OBS script (~60–90s)

Record this with Loom / OBS if you want voiceover.

## Before you record

1. Set `OPENROUTER_API_KEY` (or `OPENAI_API_KEY`) in `.env` and restart `npm run dev`.
2. Confirm the chat header shows the **AI** badge (not Demo).
3. Open two windows side-by-side: `/chat` and `/admin`.

## Script

1. **Landing (5s)** — “Bookly is an AI booking agent for local businesses.”
2. **Chat (40s)** — type naturally:
   - “What services do you offer?”
   - “I’d like a haircut tomorrow afternoon with Amina if possible”
   - Confirm the suggested slot and your name/phone
   - Show the **booking confirmation**
3. **Admin (20s)** — open Bookings calendar / list, point at the new appointment.
4. **Handoff (15s)** — in chat: “Can I talk to a person?” → show Inbox reply.
5. **Close (5s)** — “Tool-calling agent, Postgres calendar, staff handoff, WhatsApp-ready channel adapter.”

## Tips

- Use a clean browser profile; hide bookmarks bar.
- Prefer 1080p; crop to the app window.
- Add captions with the stack: Next.js · Prisma · Postgres · AI SDK · OpenRouter.
