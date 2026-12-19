# Life Dashboard

A personal dashboard for the everyday admin of life: **tasks**, **multi-currency expenses**, **habits with streaks** and **goals broken into milestones**, all on one "Today" screen. Bilingual (Spanish / English), works on mobile, and syncs across devices.

**Live demo:** [life-dashboard-2k0lsd.amplify.app](https://life-dashboard-2k0lsd.amplify.app) (create an account to try it)

![Today screen](docs/overview.png)

| Habits | Expenses | Mobile |
| --- | --- | --- |
| ![Habits](docs/habits.png) | ![Expenses](docs/expenses.png) | ![Mobile](docs/mobile.png) |

## Features

- **Today**: habits to tick off, tasks due or overdue, spending so far this month and goals in progress, each streaming in on its own.
- **Tasks**: due dates, three priority levels, overdue highlighting, a list of completed tasks. Tap a task (or its pencil) to edit its title, date or priority, with quick picks for today, tomorrow, in a week or no date.
- **Calendar**: a month view with pending tasks on their due dates and your own events (exams, appointments…), each with an optional time and notes. Pick a day to see it, add an event or a task for it, or edit and delete events; the next 30 days are listed alongside, and upcoming events also show on Today.
- **Expenses in any currency**: log in CNY, VND, THB, HKD, USD… and see totals in your main currency. The exchange rate is **frozen when you save** each expense, so past totals never move with the market. Includes a per-category breakdown and a month-to-date comparison with last month.
- **Import from Alipay and WeChat Pay**: upload the bill each app exports (Alipay's GBK-encoded CSV, WeChat's Excel or CSV). Completed spending is picked out, partial refunds are netted, a category is suggested for each payment, and order numbers prevent duplicates when the same bill is imported twice.
- **Apple Pay logging**: an iPhone Shortcuts automation calls `POST /api/expenses` after every Apple Pay payment. It authenticates with a personal key created in Settings; only a SHA-256 hash of the key is stored, and two `SECURITY DEFINER` Postgres functions check it, so the endpoint never needs a service-role secret. Amounts like `3,50 €`, `CN¥25.00` or `$1,234.56` are parsed, retries are de-duplicated, and the category is guessed from the merchant.
- **Spending analysis**: pick a period (this month, last month, 3 months, this year), see categories ranked by spending with share and payment count, tap one to filter everything to it, follow the last six months, and spot the largest expenses. Any expense's category can be changed right from the list.
- **Habits**: a 14-day strip of "seal" stamps. Daily habits track streaks, and habits like "gym 3× a week" track weekly progress.
- **Goals**: target dates with a countdown, milestones and a progress bar.
- **Settings**: main currency and timezone. Your timezone decides when "today" starts, so a habit ticked at 23:30 in Shanghai counts for the right day.
- **i18n**: `/es` and `/en` routes, chosen automatically from your browser and remembered in a cookie.
- **Dark mode**: a palette of its own, not an automatic inversion.

## Stack

| | |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) App Router, Server Components, Server Actions, Cache Components (Partial Prerendering) |
| Data & auth | [Supabase](https://supabase.com): Postgres, email/password auth, Row Level Security |
| UI | Tailwind CSS 4, Lucide icons, Schibsted Grotesk |
| Language | TypeScript (strict) |
| Tests | Vitest, for date, streak and currency logic |

### Architecture notes

- **Static shell, streamed data.** Every page's frame (navigation, headings, forms) is prerendered per language. Anything that depends on the signed-in user streams in behind a `<Suspense>` boundary.
- **Security in the database.** Every table has RLS policies that limit rows to `auth.uid()`, so a bug in the app still can't read another user's data. Child rows (habit logs, milestones) also check that their parent belongs to the same user.
- **Data access layer.** `src/lib/session.ts` is the only place that reads the session. It's wrapped in React `cache()`, so the many sections of one page share a single lookup.
- **Proxy** (`src/proxy.ts`) adds the language prefix, refreshes the Supabase session cookie and redirects signed-out visitors.
- **Exchange rates** come from [open.er-api.com](https://open.er-api.com), with no key needed. They're cached for hours with `"use cache"` and fall back to built-in rates if the service is down.
- **Dates as calendar days.** Days are stored as `YYYY-MM-DD` and computed in the user's timezone, which avoids off-by-one bugs at midnight.

## Getting started

1. **Create a Supabase project** at [supabase.com](https://supabase.com) (the free tier is enough).
2. **Create the schema**: in the Supabase dashboard, open *SQL Editor* and run the files in [`supabase/migrations`](supabase/migrations) in order: `0001_init.sql` (tables and Row Level Security), then `0002_grants.sql` (API access for signed-in users) `0003_expense_import.sql` (duplicate protection for imported payments) `0004_api_tokens.sql` (personal keys for Apple Pay logging) and `0005_events.sql` (calendar events).
3. **Configure the app**:
   ```bash
   cp .env.example .env.local
   # fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
   npm install
   npm run dev
   ```
4. Open http://localhost:3000 and create an account.

> **Email confirmation.** Supabase asks new users to confirm their email by default. To make the link land on this app, go to *Authentication → Email Templates → Confirm signup* and point it to
> `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`, then set your *Site URL* under *Authentication → URL Configuration*. For a quick local demo you can turn confirmation off instead.

### Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm test           # unit tests
npm run lint       # ESLint
npm run typecheck  # TypeScript
```

## Deploying to AWS Amplify

The repository includes an [`amplify.yml`](amplify.yml) with the build settings (Node.js 22, Next.js SSR output).

1. In the AWS console, open **Amplify → Create new app → GitHub** and pick this repository and the `main` branch.
2. Under **Environment variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Deploy. Every push to `main` deploys again automatically.
4. In Supabase, under *Authentication → URL Configuration*, set the *Site URL* to your Amplify URL (`https://main.<app-id>.amplifyapp.com`) and add it to *Redirect URLs*.

> Amplify sends each page when it's complete instead of streaming it, so the sections of a page appear together rather than one by one. Everything else works the same.

## Project structure

```
src/
  app/
    [lang]/              # /es and /en
      login/             # sign in / sign up
      (app)/             # signed-in area with sidebar
        page.tsx         # Today
        tasks/ expenses/ habits/ goals/ settings/
    auth/confirm/        # email confirmation handler
  components/            # shared UI (habit seals, category bars, task rows…)
  i18n/                  # typed dictionaries (es is the source of truth)
  lib/                   # session, dates, streaks, currency, rates, Supabase clients
  proxy.ts               # locale + session + auth redirects
supabase/migrations/     # SQL schema with RLS
```

## Roadmap ideas

- Monthly budgets per category with alerts
- Recurring tasks and expenses
- A trip mode that groups expenses by trip and splits them per day
- CSV export of expenses
- Installable PWA with offline support
