# Life Dashboard

A personal dashboard for the everyday admin of life: **tasks**, a **calendar**, **multi-currency expenses**, **habits with streaks** and **goals broken into milestones**, all on one "Today" screen. Bilingual (Spanish / English), built for phones as much as desktops, and synced across devices.

**Live demo:** [life-dashboard-2k0lsd.amplify.app](https://life-dashboard-2k0lsd.amplify.app). Press **Try Live Demo** on the sign-in page (or open `/demo`); no account needed.

![Today screen](docs/overview.png)

| Habits | Expenses | Mobile |
| --- | --- | --- |
| ![Habits](docs/habits.png) | ![Expenses](docs/expenses.png) | ![Mobile](docs/mobile.png) |

## Why I built this

The everyday admin was scattered: spending in several currencies, spread across Alipay, WeChat Pay and Apple Pay; habits in one app, deadlines in another, long-term goals nowhere in particular. I wanted one screen that answers "what matters today, and where did the money go?", with totals in a single currency that don't change when exchange rates move.

It's also a place to do the unglamorous parts properly: row-level security in the database, correct calendar days across timezones, and money that adds up.

## Features

- **Today**: a summary strip (habits stamped, tasks due, this month's spending against last month, next event), then habits to tick off, tasks due or overdue, spending, upcoming events and goals in progress, each streaming in on its own.
- **Quick Add**: record an expense or a task from anywhere. On a phone, the **+** in the tab bar opens a bottom sheet with the amount field first, category chips and your last currency; on a computer press <kbd>N</kbd> or <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd>.
- **Tasks**: due dates, three priority levels, overdue highlighting, a list of completed tasks. Tap a task (or its pencil) to edit its title, date or priority, with quick picks for today, tomorrow, in a week or no date.
- **Calendar**: a month view with pending tasks on their due dates and your own events (exams, appointments…), each with an optional time and notes. Pick a day to see it, add an event or a task for it, or edit and delete events; the next 30 days are listed alongside.
- **Expenses in any currency**: log in CNY, VND, THB, HKD, USD… and see totals in your main currency. The exchange rate is **frozen when you save** each expense, so past totals never move with the market. Edit any expense, search by description or category, and export to CSV.
- **Monthly budgets**: an optional limit per category, with a progress bar and a clear "over by" when you pass it.
- **Spending analysis**: pick a period (this month, last month, 3 months, this year), compare it with the same stretch before it, see categories ranked by spending, follow the last six months and spot the largest expenses.
- **Import from Alipay and WeChat Pay**: upload the bill each app exports (Alipay's GBK-encoded CSV, WeChat's Excel or CSV). Completed spending is picked out, partial refunds are netted, a category is suggested for each payment, and order numbers prevent duplicates when the same bill is imported twice.
- **Apple Pay logging**: an iPhone Shortcuts automation logs every payment through the [API](#api).
- **Habits**: a 14-day strip of "seal" stamps and a year-long heatmap. Daily habits track streaks, and habits like "gym 3× a week" track weekly progress. Archive a habit and restore it later.
- **Goals**: target dates with a countdown, milestones and a progress bar.
- **Forgiving by design**: stamps and ticks respond immediately; deleting a task, expense, event or milestone offers **Undo**; deleting a habit or a goal asks first; a failed save shows why and keeps what you typed.
- **Settings**: main currency, timezone and light / dark / system theme. Your timezone decides when "today" starts, so a habit ticked at 23:30 in Shanghai counts for the right day.
- **i18n**: `/es` and `/en` routes, chosen automatically from your browser and remembered in a cookie.

## Demo Mode

`/demo` (or `/demo?lang=en`) opens the whole app with sample data for an international student: expenses in CNY, EUR, USD and HKD, habits with months of history, exams, tasks and goals. All dates are relative to today, so it never looks stale.

- No account, and **no requests to Supabase**, so it works even without a configured project.
- Your changes are kept as a short log in two cookies in your own browser. The log has a size limit: after a great many changes, the oldest ones drop off. **Reset** starts over and **Exit** leaves.
- Importing bills and creating API keys are turned off.

## API

Both endpoints under `/api/expenses` authenticate with a personal key created in **Settings** (`Authorization: Bearer <key>`). Only a SHA-256 hash of the key is stored, and two `SECURITY DEFINER` Postgres functions check it, so the server never needs a service-role secret.

| Request | What it does |
| --- | --- |
| `POST /api/expenses` | Logs one expense. JSON body: `amount` (`"3,50 €"`, `"CN¥25.00"`, `"A$12"` or `3.5`), `merchant`, and optionally `currency`, `category`, `lang`. Returns `{ ok, message }`; `201` when saved, `200` if it was already there. |
| `GET /api/expenses` | Checks a key without saving anything. |
| `GET /api/expenses/export` | Downloads your expenses as CSV. Uses your signed-in session, not an API key. Optional `period`, `category`, `q`, `lang`. |

```bash
curl -X POST https://your-app.example/api/expenses \
  -H "Authorization: Bearer $LIFE_DASHBOARD_KEY" \
  -H "Content-Type: application/json" \
  -d '{"amount":"CN¥25.00","merchant":"Luckin Coffee","lang":"en"}'
```

The currency is read from the amount (`NT$`, `HK$`, `R$` and the like are told apart from a plain `$`), the category is guessed from the merchant, and the same payment sent twice within a minute is stored once.

## Stack

| | |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) App Router, Server Components, Server Actions, Cache Components (Partial Prerendering) |
| Data & auth | [Supabase](https://supabase.com): Postgres, email/password auth, Row Level Security |
| UI | React 19, Tailwind CSS 4, Lucide icons, Schibsted Grotesk |
| Language | TypeScript (strict) |
| Tests | Vitest: dates, streaks, currencies, amount parsing, pagination and the demo data |
| CI | GitHub Actions: lint, typecheck, test, build |

### Architecture notes

- **Static shell, streamed data.** Every page's frame (navigation, headings, forms) is prerendered per language. Anything that depends on the signed-in user streams in behind a `<Suspense>` boundary.
- **Security in the database.** Every table has RLS policies that limit rows to `auth.uid()`, so a bug in the app still can't read another user's data. Child rows (habit logs, milestones) also check that their parent belongs to the same user.
- **No silent truncation.** Supabase returns at most 1,000 rows per request, so expenses and habit history are read page by page (`src/lib/paginate.ts`). Streaks are counted over the full history.
- **Writes report back.** Server Actions return `{ error?, warning?, undo? }` instead of throwing, and the forms show it next to what you typed. Ticks and stamps use `useOptimistic`.
- **Data access layer.** `src/lib/session.ts` is the only place that reads the session. It's wrapped in React `cache()`, so the many sections of one page share a single lookup.
- **Demo mode swaps the database, not the pages.** A small stand-in for the Supabase query builder (`src/lib/demo/`) serves seeded data plus the visitor's change log, so the demo runs the same components and actions as a real account.
- **Proxy** (`src/proxy.ts`) adds the language prefix, refreshes the Supabase session cookie and redirects signed-out visitors.
- **Exchange rates** come from [open.er-api.com](https://open.er-api.com), with no key needed. Live rates are cached for hours with `"use cache"`. If the service doesn't answer within 5 seconds, built-in approximate rates are used, the app says so, and they are never cached as live.
- **Budgets need no migration.** They're stored in the user's Supabase Auth metadata. They are preferences only the owner reads, not data anything else depends on.
- **Dates as calendar days.** Days are stored as `YYYY-MM-DD` and computed in the user's timezone, which avoids off-by-one bugs at midnight.

## Getting started

To look around without setting anything up in Supabase, run `npm install && npm run dev` with placeholder values in `.env.local` and open http://localhost:3000/demo.

For real accounts:

1. **Create a Supabase project** at [supabase.com](https://supabase.com) (the free tier is enough).
2. **Create the schema**: in the Supabase dashboard, open *SQL Editor* and run the files in [`supabase/migrations`](supabase/migrations) in order: `0001_init.sql` (tables and Row Level Security), `0002_grants.sql` (API access for signed-in users), `0003_expense_import.sql` (duplicate protection for imported payments), `0004_api_tokens.sql` (personal keys for Apple Pay logging) and `0005_events.sql` (calendar events).
3. **Configure the app**:
   ```bash
   cp .env.example .env.local
   # fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
   npm install
   npm run dev
   ```
4. Open http://localhost:3000 and create an account.

> **Email confirmation.** Supabase asks new users to confirm their email by default. To make the link land on this app, go to *Authentication → Email Templates → Confirm signup* and point it to
> `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`, then set your *Site URL* under *Authentication → URL Configuration*. For a quick local try you can turn confirmation off instead.

### Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm test           # unit tests
npm run lint       # ESLint
npm run typecheck  # route types + TypeScript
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
      login/             # sign in / sign up / try the demo
      (app)/             # signed-in (or demo) area
        page.tsx         # Today
        tasks/ calendar/ expenses/ habits/ goals/ settings/
    api/expenses/        # API key endpoint and CSV export
    auth/confirm/        # email confirmation handler
    demo/                # starts Demo Mode
  components/            # shared UI (habit seals, quick add, toasts, charts…)
  i18n/                  # typed dictionaries (es is the source of truth)
  lib/                   # session, dates, streaks, currency, rates, pagination
    demo/                # sample data and the in-browser stand-in database
  proxy.ts               # locale + session + auth redirects
supabase/migrations/     # SQL schema with RLS
```

## Roadmap ideas

- Budget alerts before you hit the limit
- Recurring tasks and expenses
- A trip mode that groups expenses by trip and splits them per day
- Installable PWA with offline support

## License

[MIT](LICENSE)
