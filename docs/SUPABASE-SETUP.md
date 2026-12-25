# Supabase setup — turning on the real backend and login

The app already contains the backend code. It runs in **local demo mode**
(data in the browser, role switcher preview) until you complete this guide.
After these steps it uses **Supabase** = PostgreSQL + PostGIS (spatial
database) + Auth (real login) + private photo storage, with Row Level
Security enforcing who can see and do what. It fits the free tier and the
existing Vercel deployment.

You need: a computer browser (easier than the phone for SQL), about
20 minutes, and your email. **Never send any key or password to Muse in
chat** — you paste keys only into Vercel yourself (step 7).

> ⚠️ The one dangerous key: Supabase shows an **anon / publishable** key
> (safe in the website — database policies enforce access) and a
> **service_role / secret** key (bypasses ALL security). This app never
> needs the secret key. Never put it in Vercel variables, never in a
> `NEXT_PUBLIC_` variable, never in git, never in chat.

## Step 1 — Create the Supabase project

1. Go to <https://supabase.com> → **Start your project** → sign in
   (GitHub sign-in is fine).
2. **New project**. Name: `orycteswatch`. Choose a strong database
   password and save it in your password manager (you rarely need it;
   it is NOT used by the website).
3. Region: pick the closest to Algeria offered (e.g. EU West / Paris or
   Frankfurt). Plan: **Free**.
4. Wait until the project finishes creating (a few minutes).

## Step 2 — Run the migration SQL (creates tables, security, photo bucket)

1. In the project, left menu → **SQL Editor** → **New query**.
2. Open the file `supabase/migrations/20251225113000_backend_auth_rls.sql`
   from the GitHub repository, copy **all** of it, paste into the editor.
3. Click **Run**. It should finish with “Success. No rows returned.”
   - This one file creates: profiles/roles, farms, visits, palm
     observations, pest evidence, environmental variables, photograph
     metadata, verification records, PostGIS geometry + indexes, the
     evidence-rule triggers (submission never confirmed; farmer report /
     damage / larva-only can never confirm), Row Level Security policies,
     the public aggregate views, and the private `evidence-photos`
     storage bucket with its policies.
   - Run it **once**. If you run it again it will error because the
     objects already exist — that is expected, do not force it.

## Step 3 — Check the photo bucket (30 seconds)

Left menu → **Storage**: you should see bucket **`evidence-photos`** marked
**Private**. If it is missing, create it manually: **New bucket**, name
exactly `evidence-photos`, **Public bucket: OFF**. (Its access policies
come from the SQL in step 2; photos are opened only through short-lived
signed URLs for authorised roles.)

## Step 4 — Make accounts invite-only (important)

Left menu → **Authentication** → **Sign In / Providers** (or **Settings**):

1. **Allow new users to sign up: OFF.** There is no public registration,
   no anonymous guest sign-in, and no “first admin claim” in this app —
   by design.
2. Email provider stays **enabled** (password + magic link).
3. Optional but recommended: **Authentication → URL Configuration** →
   set **Site URL** to `https://oryctes-watch.vercel.app` and add
   redirect URL `https://oryctes-watch.vercel.app/auth/callback`
   (so magic links return to the app).

## Step 5 — Create your user account

1. **Authentication → Users → Add user → Create new user** (or “Invite
   user” to receive an email link).
2. Use your own email and a strong password. Tick **Auto Confirm User**
   if offered.
3. At this point your account exists but has **no role yet** — it can see
   only the public view. That is the safe default for every new account.

## Step 6 — Make yourself admin (one SQL snippet)

**SQL Editor → New query**, replace the email with yours, **Run**:

```sql
update public.profiles
set role = 'admin', display_name = 'Abdelkader Atia'
where email = 'YOUR-EMAIL@example.com';
```

Check it worked (should show one row, role `admin`):

```sql
select email, display_name, role from public.profiles;
```

This SQL step is the only way the first admin is created. Afterwards you
assign other people's roles inside the app (**Team & Roles** page).

## Step 7 — Copy the two public values into Vercel

1. Supabase: **Project Settings → API** (or **Connect**). Copy:
   - **Project URL** — looks like `https://abcdefgh.supabase.co`
   - **anon / publishable key** — the long key labelled `anon` /
     publishable. **Not** the `service_role` / secret key.
2. Vercel: open the **oryctes-watch** project → **Settings →
   Environment Variables**. Add both, for **Production** (and Preview if
   you want):
   - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = the anon key
3. Save. Do not add any other Supabase key.

## Step 8 — Redeploy and test login

1. Vercel → **Deployments** → latest deployment → **⋯ → Redeploy**
   (environment variables only apply to new deployments).
2. Open <https://oryctes-watch.vercel.app> — the banner should now say
   the app is connected to the research database (no more demo banner).
3. Tap **Log in**, sign in with your email + password (or request a
   magic link). You should see your name and **Admin** in the sidebar.
4. Quick checks:
   - Open the site in a private/incognito window (logged out): dashboard
     aggregates, map and literature work; Farm Registry / Field Survey
     redirect to login.
   - Register one real farm, record one visit with a photo, then verify
     it from Verification (as admin you still cannot confirm a
     farmer-report-only or larva-only record — try it, it must refuse).
   - Invite a teammate: Supabase **Authentication → Users → Invite**,
     then assign their role in the app under **Team & Roles**. Until you
     assign a role they see only the public view.

## If something goes wrong

- **Still demo banner:** the two Vercel variables are missing/misnamed, or
  you did not redeploy after adding them (step 8.1).
- **Login works but “no role yet”:** step 6 did not match your email —
  re-run the `select` check and fix the email spelling.
- **Magic link opens the wrong site:** fix Site URL / redirect URL
  (step 4.3).
- **SQL error in step 2:** copy the exact error message and send it to
  Muse (error text is safe to share; keys and passwords are not).
- **Turning the backend off again:** remove the two Vercel variables and
  redeploy — the app returns to local demo mode. Data already in
  Supabase stays there.

## What the security model guarantees

- Public/anonymous visitors can read **only aggregate counts** (by status
  and commune) plus literature and borders — never farm rows, coordinates,
  photos or personal data. This is enforced by Postgres Row Level
  Security, not by hiding buttons.
- Field technicians create/edit **their own** farms and visits;
  researchers read/write field data; reviewers verify but never submit
  and never verify their own submissions; admin manages roles.
- Confirmation requires a verifier, adult fore-tibia morphology/photo,
  rearing to adult, or COI, plus confidence and a written basis —
  enforced by database triggers even if a client is tampered with.
- Verification history is append-only; original submissions are preserved.
- Evidence photos live in a **private** bucket, opened via signed URLs.
