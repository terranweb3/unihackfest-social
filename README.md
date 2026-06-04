# UniHackfest Socials Post

Bilingual internal social post planning app for `unihackfest.vn`, built with React, Vite, Tailwind CSS v4, shadcn/ui, and Supabase.

## Features

- Email/password auth with Supabase.
- First admin bootstrap email: `terran@corelia.academy`.
- Admin dashboard for posts, schedules, partners, partner categories, platforms, and user assignment.
- Partner dashboard for viewing shared posts and editing shared draft content fields.
- Draft/scheduled post workflow with Asia/Ho_Chi_Minh display timezone.
- Asset links and notes, without file upload in v1.

## Run locally

```bash
pnpm install
pnpm dev
```

The dev server runs on `http://127.0.0.1:5173/` by default.

## Supabase env

Create `.env.local` from `.env.example` and add your project values:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

The browser client is available at `src/lib/supabase.ts`.

## Supabase local development

Docker must be running before starting the local Supabase stack.

```bash
supabase start
supabase migration up --local
```

Create users manually in Supabase Dashboard Auth. Set a temporary password for the user, then share it out-of-band.
Alternatively, deploy the `admin-create-user` Edge Function so app admins can create users from Settings:

```bash
supabase functions deploy admin-create-user
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Local Supabase signup is disabled in `supabase/config.toml`. For the hosted project, disable Email signups in Supabase Dashboard Auth settings as well.

When a bootstrap admin email is created in Supabase Auth, the database trigger sets `profiles.app_role = 'admin'`. Bootstrap admins are defined in `app_private.is_bootstrap_admin_email()` (see migration `20260604170000_bootstrap_admin_emails.sql`):

- `terran@corelia.academy`
- `buingockhanh08032003@gmail.com`

Other manually created users become `partner` by default.

If an Auth user already existed before the trigger was added, run the latest migration to backfill `profiles`:

```bash
supabase migration up
```

To add another bootstrap admin, append the email in `supabase/migrations/20260604170000_bootstrap_admin_emails.sql` (or a new migration that updates `app_private.is_bootstrap_admin_email`), run `supabase db push`, and ensure the user exists in Supabase Auth. For a one-off promotion without changing the function:

```sql
update public.profiles
set app_role = 'admin'
where lower(email) = 'your-admin@email.com';
```

Use Partners to add organizations such as MEXC, SOLANA, or UEF. Then use Settings to attach each account to its partner and optional partner category.

## Deploy on Netlify

The repo includes [`netlify.toml`](netlify.toml) for a static Vite build (`pnpm build` → `dist/`) and SPA routing.

### 1. Connect the site

1. In [Netlify](https://app.netlify.com/), **Add new site** → **Import an existing project** → connect the Git repo.
2. Netlify should detect:
   - **Build command:** `pnpm build`
   - **Publish directory:** `dist`
3. Deploy once without env vars only to verify the build pipeline; the app will show the missing-env state until Supabase variables are set.

### 2. Environment variables

In **Site configuration → Environment variables**, add (all deploy contexts that run builds):

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) key |

These are embedded at **build time**. After changing them, trigger **Deploys → Trigger deploy → Clear cache and deploy site**.

### 3. Supabase Auth (hosted project)

In **Supabase Dashboard → Authentication → URL configuration**:

- **Site URL:** `https://<your-netlify-site>.netlify.app` (or custom domain)
- **Redirect URLs:** add `https://<your-netlify-site>.netlify.app/**` (and custom domain if used)

Keep **Email signups disabled** for production if you rely on admin-created accounts only.

### 4. Custom domain (optional)

Add the domain in Netlify, then update Supabase **Site URL** and **Redirect URLs** to match.

### Local Netlify CLI (optional)

```bash
pnpm build
npx netlify-cli deploy --prod --dir=dist
```

Set the same `VITE_*` variables in the Netlify site or via `netlify env:import` before a production deploy.

## Useful commands

```bash
pnpm lint
pnpm build
pnpm dlx shadcn@latest add <component>
```
