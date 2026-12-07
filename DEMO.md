# Bookly demo

Checked-in walkthrough: [`docs/demo/bookly-demo.mp4`](./docs/demo/bookly-demo.mp4)  
Also live at: https://bookly-one-xi.vercel.app/bookly-demo.mp4

Recaptured slideshow (~22s): landing (salon + gym) → salon booking card + handoff → gym chat switch → admin calendar → handoff inbox → gym services/staff with admin business switcher.

---

## Optional: narrated Loom / OBS script (~60–90s)

Record this with Loom / OBS if you want voiceover.

## Before you record

1. Set `OPENROUTER_API_KEY` (or `OPENAI_API_KEY`) in `.env` and restart `npm run dev`.
2. Confirm the chat header shows the **AI** badge (not Demo).
3. Open two windows side-by-side: `/chat` and `/admin`.

## Script

1. **Landing (5s)** — “Bookly is an AI booking agent for local businesses — salon and gym.”
2. **Salon chat (35s)** — type naturally:
   - “What services do you offer?”
   - “I’d like a haircut tomorrow afternoon with Amina if possible”
   - Confirm the suggested slot and your name/phone
   - Show the **booking confirmation** card
3. **Gym switch (10s)** — flip to Iron Lane Fitness; ask about personal training.
4. **Admin (20s)** — open Bookings calendar for the salon; use the business switcher to gym Services.
5. **Handoff (15s)** — in salon chat: “Can I talk to a person?” → show Inbox reply.
6. **Close (5s)** — “Tool-calling agent, Postgres calendar, staff handoff, WhatsApp-ready channel adapter.”

## Tips

- Use a clean browser profile; hide bookmarks bar.
- Prefer 1080p; crop to the app window.
- Add captions with the stack: Next.js · Prisma · Postgres · AI SDK · OpenRouter.

## Regenerate frame seed (local)

```bash
npx tsx scripts/seed-demo-frames.ts
# then set localStorage bookly_webchat_id_northshore-cuts to the printed externalId
```
