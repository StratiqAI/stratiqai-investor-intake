# Set up the DB in StratiqAI-intake-chat-Barbara (via Dashboard)

If the Supabase CLI isn’t linked yet, you can create the schema directly in the project **StratiqAI-intake-chat-Barbara** (project ref: `iyqykzkrslehibveawzt`) using the SQL Editor.

## Steps

1. Open [Supabase Dashboard](https://supabase.com/dashboard) and select the project **StratiqAI-intake-chat-Barbara** (or the project with ref `iyqykzkrslehibveawzt`).
2. Go to **SQL Editor** → New query.
3. **Copy the SQL inside the migration file** — not the file path.
   - On your computer, open the file:  
     `stratiqai-investor-intake/supabase/migrations/20260313120000_baseline_schema.sql`  
     (in Cursor/VS Code, File Explorer, or Notepad.)
   - Select All (Ctrl+A), then Copy (Ctrl+C). You should be copying hundreds of lines of SQL that start with `-- StratiqAI Investor Intake` and `CREATE OR REPLACE FUNCTION`.
4. In Supabase SQL Editor, paste (Ctrl+V) so the editor contains that SQL.
5. Click **Run** (or Ctrl+Enter).

**Check:** After pasting, the first line should be the comment `-- StratiqAI Investor Intake`, not a file path.  
**Do not paste the file path** (e.g. `stratiqai-investor-intake/supabase/...`) into the SQL Editor — that is not valid SQL.

You should see “Success. No rows returned.” The migration creates:

- **Core:** `auth_subscriber_id()`, `stratiqai_subscribers`, `companies`, `participants`, `transcripts`
- **Extraction:** `experience`, `investment_criteria`, `geographic_locations`, `investor_asset_types`, `capital_availability`, `decision_process`, `key_quotes`, `motivation`, `organization_context`
- **RLS** on all tables and **triggers** for `updated_at`

## Optional: seed one subscriber and participant (for testing chat)

After the migration, you can insert a test subscriber and participant so the chat UI has a valid `participant_id`:

```sql
-- Insert a test subscriber
INSERT INTO public.stratiqai_subscribers (id, name, slug, subscription_status)
VALUES ('11111111-1111-1111-1111-111111111111', 'Test Subscriber', 'test-sub', 'active');

-- Insert a test participant (use the subscriber id above)
INSERT INTO public.participants (subscriber_id, name, email, role_title)
VALUES ('11111111-1111-1111-1111-111111111111', 'Test Investor', 'test@example.com', 'Principal');
```

Then open the chat app and use the participant’s UUID (from Table Editor → `participants`) as the Participant ID, or visit `/chat?pid=<that-uuid>`.

## Later: use CLI instead

After running `supabase login` and `npx supabase link --project-ref iyqykzkrslehibveawzt`, you can use:

- `npx supabase db push` for future migrations (this baseline will be skipped if already applied).
