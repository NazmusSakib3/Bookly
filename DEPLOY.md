# Deploy Bookly (Vercel + Neon)

## 1. Neon Postgres

1. Create a free project at [neon.tech](https://neon.tech).
2. Copy the connection string ( pooled + `?sslmode=require` ).

## 2. Vercel project

From `bookly/`:

```bash
npx vercel login
npx vercel
```

Set environment variables in the Vercel dashboard (or CLI):

| Name | Value |
|------|--------|
| `DATABASE_URL` | Neon connection string |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `AUTH_URL` | `https://YOUR-APP.vercel.app` |
| `ADMIN_EMAIL` | `admin@bookly.demo` |
| `ADMIN_PASSWORD` | strong password |
| `OPENAI_API_KEY` | your OpenAI key |
| `OPENAI_MODEL` | `gpt-4o-mini` |

## 3. Migrate + seed production

```bash
# with DATABASE_URL pointed at Neon
npx prisma db push
npm run db:seed
```

## 4. Production deploy

```bash
npx vercel --prod
```

## 5. Smoke check

- `/` landing loads
- `/chat` shows **AI** badge
- Book a service; confirm it appears on `/admin` calendar
- “talk to a person” → `/admin/inbox`
