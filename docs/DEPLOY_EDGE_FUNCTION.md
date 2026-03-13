# Deploy the investor-intake-chat edge function

The DB is already set up. To get the **edge function** live on project **StratiqAI-intake-chat-Barbara** (ref `iyqykzkrslehibveawzt`), run these from your machine. The Supabase CLI must be logged in and linked first.

## One-time: login and link

In a terminal, from the repo root (`stratiqai-investor-intake`):

```bash
npx supabase login
```

Complete the browser login. Then:

```bash
npx supabase link --project-ref iyqykzkrslehibveawzt
```

When prompted for the database password, use the password you set for the project (or reset it in Dashboard → Project Settings → Database if needed).

## Deploy the function

```bash
npx supabase functions deploy investor-intake-chat
```

That deploys the code in `supabase/functions/investor-intake-chat/` (Barbara chat, start/message/end, extraction) to your project.

## Set the Anthropic secret

The function needs `ANTHROPIC_API_KEY`. Either:

**Dashboard:** Project Settings → Edge Functions → Secrets → add `ANTHROPIC_API_KEY` with your key.

**CLI (after link):**

```bash
npx supabase secrets set ANTHROPIC_API_KEY="your-anthropic-key"
```

## Verify

- In the dashboard: **Edge Functions** should list `investor-intake-chat`.
- The frontend calls: `https://iyqykzkrslehibveawzt.supabase.co/functions/v1/investor-intake-chat` with `participant_id`, `action`, and (for message) `message`.
