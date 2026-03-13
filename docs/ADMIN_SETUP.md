# Admin area setup

The admin dashboard at `/admin` and `/admin/dashboard` uses Supabase Auth (email/password). Access to data is scoped by **subscriber**: each admin user is linked to one `stratiqai_subscribers` row.

## 1. Run the admin migration

Apply the migration that adds `subscriber_admins` and updates `auth_subscriber_id()`:

- **CLI:** `npx supabase db push` (from repo root, after `supabase link`)
- **Dashboard:** SQL Editor → paste contents of `supabase/migrations/20260313140000_subscriber_admins.sql` → Run

## 2. Create the first admin user

1. **Create a subscriber** (if you don’t have one):  
   Table Editor → `stratiqai_subscribers` → Insert row (e.g. name, slug, subscription_status).

2. **Create an Auth user:**  
   Supabase Dashboard → Authentication → Users → Add user → set email and password.

3. **Link the user to the subscriber:**  
   Insert one row into `subscriber_admins`:

   ```sql
   INSERT INTO public.subscriber_admins (auth_user_id, subscriber_id)
   VALUES (
     '<auth-users-uuid-from-step-2>',
     '<stratiqai_subscribers.id-from-step-1>'
   );
   ```

   Get `auth_users.uuid` from Authentication → Users (user’s UUID). Get `subscriber_id` from Table Editor → `stratiqai_subscribers`.

4. **Sign in:**  
   Open the app → go to `/admin` → sign in with that email and password. You’ll be redirected to `/admin/dashboard` and see companies/participants for that subscriber only.

## Routes

| Path | Purpose |
|------|--------|
| `/` | Public intake chat (participant enters ID or uses `?pid=`) |
| `/admin` | Admin login |
| `/admin/dashboard` | Admin dashboard (companies, participants, transcripts) |
