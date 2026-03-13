# StratiqAI Investor Intake (Barbara)

AI-led intake interview for CRE investors. **Barbara** conducts the conversation; structured data is extracted and stored in StratiqAI’s Supabase project for future matching to underwritten properties.

- **Backend:** Supabase (migrations + edge function `investor-intake-chat`) in this repo. All data lives in the linked StratiqAI Supabase project.
- **Frontend:** Vite + React in this repo; uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to talk to StratiqAI Supabase only.

See [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) for project setup, linking, and secrets.

## Commands

```bash
# Link to StratiqAI Supabase project (once)
npx supabase link --project-ref <project-ref>

# Apply migrations
npx supabase db push

# Deploy edge function
npx supabase functions deploy investor-intake-chat

# Frontend
cd src && npm install && npm run dev
```

## Architecture

- Chat: frontend → edge function `investor-intake-chat` (start / message / end). Edge function uses Claude (Haiku for chat, Sonnet for extraction) and writes to Postgres with service_role.
- List/select participants and companies: frontend → Supabase client (anon key + RLS by `subscriber_id`).
