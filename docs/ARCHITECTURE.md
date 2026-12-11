# Architecture

Describes the state of `main` (December 2026). Migrations `0001`–`0024`.

## Folder structure

```
app/                     Routes (App Router)
  auth/                  login, register, forgot/update-password, check-email, confirm (route), actions
  account/               profile, edit, saved searches
  listing/[id]/          detail + edit        listings/new  wizard (type, details, location + photo step)
  search/, near/, c/[slug]/, favorites/, u/[id]/ (seller)
  messages/              chat, exchange deals
  admin/                 users, settings, reports, payment review, stats
  api/ai/                chat, listing-draft, photo-check (Gemini)
  api/cron/maintenance   daily housekeeping (vercel.json)
  api/payments/bog/callback   Bank of Georgia payment callback
  api/favorites, api/listing-view
components/              auth, account, admin, chat, home, layout, listings, map, messages, pages, reports, search, ui
lib/
  supabase/              env, client, server (cookies), admin (service role), proxy (session refresh)
  auth/session.ts        getCurrentUser(): the only place that reads the session (getClaims)
  data/                  listings, profiles, locations, categories, admin-stats, sample data
  ai/                    gemini client, draft, photo check, chat, image limits
  payments/bog.ts        BOG OAuth, split order, receipt API
  validation/, search/, geo.ts, platform-settings.ts, i18n/, format.ts, routes.ts, safe-return.ts
proxy.ts                 Refreshes the Supabase session on every request
supabase/migrations/     0001–0026        supabase/tests/  *_checks.sql + supabase_shim.sql
tests/                   Vitest unit tests
scripts/db-check.sh      Applies all migrations to an empty Postgres and runs the checks
.github/workflows/ci.yml typecheck, lint, test, build + database job
```

## Principles

- **Auth on the server.** Sessions live in cookies (`@supabase/ssr`); `getCurrentUser()` verifies the JWT with `getClaims()`.
  With Cache Components enabled, anything that reads the session renders inside `<Suspense>`.
- **Business rules live in the database.** Security-definer RPCs, RLS policies and triggers (content guard, rate limits,
  photo limit, blocks) enforce them; the app mostly calls `supabase.rpc(...)`.
- **Server components by default.** Client components only for interaction (menus, favourites, map, wizard, chat).
- **One data-access layer** in `lib/data/`; sample data is used only when Supabase is not configured.
- **No hard-coded UI text.** Strings come from `lib/i18n/dictionaries/ka.ts`.
- **Launch mode.** `platform_settings` decides which listing types and categories are live (now: exchange and free).
- **Security headers** are set in `next.config.ts`; the service-role key is used only in server routes (callback, cron).

## Flows

- **Payments (BOG Split, off in launch mode).** `create_market_order` → BOG order → callback. The callback verifies the
  RSA-SHA256 signature, re-reads the status from BOG's receipt API, checks reference and currency, then calls
  `apply_bog_payment_status` in one transaction. Late payments are marked `needs_review` for an admin.
- **Cron** (`/api/cron/maintenance`, `Authorization: Bearer CRON_SECRET`): `release_expired_orders`, `expire_old_listings(60)`.
- **AI (Gemini).** `gemini-3.8-flash` with a fallback model; per-user and global quotas in `ai_usage` / `ai_chat_usage`. Quota RPCs (`ai_take_quota_for`, `ai_chat_take_quota`, …) are executable by `service_role` only, so AI routes need `SUPABASE_SERVICE_ROLE_KEY`
  (refunded on failure); suspicious listings are flagged as reports with `source = 'ai'`.
- **Search.** `search_listings` (stemmed tokens, filters, pagination), `listings_nearby` (radius), saved searches with notifications.

## Environment variables

See `.env.example`. Server-only: `SUPABASE_SERVICE_ROLE_KEY`, `BOG_*`, `CRON_SECRET`, `GEMINI_API_KEY`.

## Next

Design overhaul; e-mail notifications (needs a domain); English and Russian; paid listings and a refund process (phase 2/3).
