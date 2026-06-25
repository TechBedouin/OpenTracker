# OpenTracker — Setup Guide

Follow these steps exactly. Windows PowerShell.

## Step 1: Create Supabase Project (5 min)

1. Go to https://supabase.com and sign up (free)
2. Click **New Project**
3. Name: `edge-dev`
4. Database password: **save this somewhere** (you'll need it)
5. Region: pick one close to you
6. Wait ~2 min for provisioning

## Step 2: Get Database Connection Strings (2 min)

1. In Supabase dashboard, go to **Project Settings** (gear icon) → **Database**
2. Scroll to **Connection string** section
3. Click **Connection pooler** tab
   - Copy the URL → this is your `DATABASE_URL`
4. Click **Direct connection** tab
   - Copy the URL → this is your `DIRECT_URL`
5. Both URLs will have your project ref like `postgres.abc123xyz`
6. Replace `[YOUR-PASSWORD]` in both URLs with the password you set in Step 1

## Step 3: Enable Postgres Extensions (1 min)

1. In Supabase dashboard, go to **SQL Editor** (left sidebar)
2. Click **New query**
3. Paste this and click **Run**:
   ```sql
   CREATE EXTENSION IF NOT EXISTS pgcrypto;
   CREATE EXTENSION IF NOT EXISTS pg_trgm;
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
4. You should see "Success. No rows returned"

## Step 4: Install Dependencies (3 min)

Open PowerShell in the app directory:
```powershell
cd C:\Users\insar\trading\app
npm install
```

If you see warnings, that's normal. If you see errors, paste them and I'll fix.

## Step 5: Configure Environment (2 min)

```powershell
Copy-Item .env.local.example .env.local
notepad .env.local
```

Fill in:
- `DATABASE_URL` (from Step 2)
- `DIRECT_URL` (from Step 2)
- `NEXTAUTH_SECRET` — generate with this PowerShell command, paste the result:
  ```powershell
  [System.Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
  ```

Optionally fill in:
- `AI_PROVIDER` and one of the API keys
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` for Google sign-in
- `RESEND_API_KEY` for real emails (otherwise emails log to console in dev)

Save and close notepad.

## Step 6: Push Database Schema (1 min)

```powershell
npm run db:push
```

This creates 81 tables. You should see output like:
```
✔ Generated Prisma Client (v5.22.0)
🚀  Your database is now in sync with your schema.
```

If you get errors about extensions, make sure Step 3 worked.

## Step 7: Start the App (30 sec)

```powershell
npm run dev
```

Wait for:
```
✓ Ready in 2.3s
○ Local: http://localhost:3000
```

Open http://localhost:3000 in your browser.

You should be redirected to /sign-in. Click "Sign up" to create your first account.

## Step 8: Verify Everything Works (1 min)

1. Sign up with any email
2. Check your console — if `RESEND_API_KEY` is empty, the verification email will be logged to the terminal instead of sent
3. You should land on the dashboard
4. Try the Profile and Account pages from the sidebar

## Common Issues

### "Invalid environment variables" error
Check that all required fields in `.env.local` are filled. The error message tells you which one.

### "Can't reach database"
- Verify DATABASE_URL works in a separate Postgres client (try TablePlus or pgAdmin)
- Make sure your Supabase project is not paused (free tier pauses after 7 days of inactivity)
- Check your IP isn't blocked in Supabase → Settings → Database → Connection Pooling

### "PrismaClientInitializationError"
Run `npm run db:generate` to regenerate the client, then restart the dev server.

### Tailwind classes not applying
1. Make sure you saved `.env.local` with `NODE_ENV=development`
2. Restart the dev server (Ctrl+C, then `npm run dev` again)

### NextAuth errors on /sign-in
- Verify NEXTAUTH_SECRET is set in `.env.local`
- Verify NEXTAUTH_URL matches your actual URL (default: http://localhost:3000)

## What's Next?

Once your app runs:
1. Try the dashboard
2. Try signing in
3. Try setting up 2FA from the Account page
4. Tell me "ready" and I'll launch Week 2 sub-agents to build:
   - Trade Log
   - Account Sync
   - Risk Engine
   - Mind State

That's the first vertical slice: a trader can log a trade end-to-end.

## Optional: Deploy to Vercel (10 min)

1. Push your code to GitHub
2. Go to https://vercel.com and import the repo
3. Set the same env vars from `.env.local` in Vercel project settings
4. Deploy
5. Vercel will give you a URL like `edge-xyz.vercel.app`
6. Set `NEXTAUTH_URL` in Vercel to that URL
7. Add the Vercel URL to Supabase → Authentication → URL Configuration (Allowed Redirect URLs)

That's it. You have a production app.
