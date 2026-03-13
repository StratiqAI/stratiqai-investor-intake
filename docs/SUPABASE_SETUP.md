# StratiqAI Supabase project setup

All data and backend for the Investor Intake (Barbara) live in **one StratiqAI Supabase project**. Do not use Lovable's or any other internal database.

## 1. Create or confirm the project

- In [Supabase Dashboard](https://supabase.com/dashboard), create a new project under the StratiqAI org/account (or use an existing StratiqAI project).
- Note the **Project URL** and **anon (public) key** for the frontend.
- Note the **service_role key** (Settings → API) — used only by the edge function; never expose it in the frontend.

## 2. Link this repo

From the repo root:

```bash
npx supabase link --project-ref iyqykzkrslehibveawzt
```

Project ref is also set in `supabase/config.toml` as `project_id`.

## 3. Secrets (Edge Function)

The edge function needs `ANTHROPIC_API_KEY` for Claude (Haiku chat, Sonnet extraction). Set it via CLI (from repo root, after linking) or in the dashboard.

**CLI (recommended):**

```bash
npx supabase secrets set ANTHROPIC_API_KEY="your-anthropic-key-here"
```

**Dashboard:** Project Settings → Edge Functions → Secrets → Add `ANTHROPIC_API_KEY`.

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically to edge functions.

## 4. Run migrations and deploy

**Database:** Run the baseline migration (see [DB_SETUP_VIA_DASHBOARD.md](DB_SETUP_VIA_DASHBOARD.md) if not using CLI).

**Edge function:** Requires Supabase login and link from your machine. See **[DEPLOY_EDGE_FUNCTION.md](DEPLOY_EDGE_FUNCTION.md)** for step-by-step:

```bash
npx supabase login
npx supabase link --project-ref iyqykzkrslehibveawzt
npx supabase functions deploy investor-intake-chat
```

## 5. Frontend env

In the app (e.g. `.env` or `.env.local`):

- `VITE_SUPABASE_URL` = StratiqAI project URL  
- `VITE_SUPABASE_ANON_KEY` = StratiqAI anon key  

Never put the service_role key in the frontend.
