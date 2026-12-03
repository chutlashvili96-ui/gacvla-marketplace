# Architecture

## Folder structure

```
gacvla-marketplace/
├── app/                    Routes (App Router)
│   ├── page.tsx            Homepage (server component)
│   ├── layout.tsx          Fonts, header, footer, mobile tab bar
│   ├── auth/               login, register, forgot-password, update-password, check-email,
│   │                       confirm/route.ts (e-mail links), actions.ts (Server Actions)
│   ├── account/            Signed-in user's profile
│   ├── c/[slug]/           Category pages (Phase 2: listing results)
│   ├── listing/[id]/       Listing detail (Phase 2)
│   └── search/, listings/new, favorites, about, …   placeholders (some require login)
├── components/
│   ├── auth/               AuthShell, form fields, LoginForm/RegisterForm/…, RequireUser
│   ├── layout/             SiteHeader, AccountArea, UserMenu, CategoryMenu, SiteFooter, MobileTabBar, Logo, ComingSoon
│   ├── home/               Hero, SwapIllustration, CategoryGrid, NearbyListings, PostAdBanner, SectionHeader
│   ├── listings/           ListingCard, ListingMedia, ListingTypeBadge, FavoriteButton, ListingGrid, ListingRail
│   ├── search/             SearchForm (plain GET form), HeroSearchSentinel
│   └── ui/                 Button / ButtonLink, Container
├── lib/
│   ├── supabase/           env, server client (cookies), proxy session refresh
│   ├── auth/               getCurrentUser() data access layer, safe redirects
│   ├── types.ts            Domain types (mirror the SQL schema)
│   ├── data/               listings.ts (data-access API), sample data, categories, locations
│   ├── i18n/               Locale config and dictionaries (ka now; en/ru later)
│   ├── format.ts           GEL prices and publication dates
│   └── routes.ts           Central URL builders
├── public/                 Static files (favicon, images)
├── styles/
│   └── globals.css         Tailwind import and design tokens (@theme)
├── proxy.ts                Refreshes the Supabase session on every request
├── supabase/migrations/    0001 profiles + auth (run this), 0002 marketplace tables (draft)
├── docs/                   This document
├── package.json
└── README.md
```

## Principles

- **Auth on the server.** Supabase sessions live in cookies (`@supabase/ssr`). `getCurrentUser()` in
  `lib/auth/session.ts` is the only place that reads the session; it verifies the JWT with `getClaims()`.
  With Cache Components enabled, anything that reads the session renders inside `<Suspense>`, so the rest of
  each page is still prerendered and loads instantly.
- **Server components by default.** Client components are used only for interaction: the category menu,
  the favorite toggle, scrolling rows, the district filter and the hero/header search hand-off.
- **One data-access layer.** Pages call `getRecentListings()`, `getPopularListings()` and the like from `lib/data/listings.ts`.
  Phase 2 replaces their bodies with Supabase queries and leaves the pages untouched.
- **No hard-coded UI text.** Components receive the `Dictionary`. Adding English or Russian means adding a
  dictionary file and a locale segment or middleware.
- **Geography as data.** Regions, cities and Tbilisi districts are tables, so expanding beyond Tbilisi needs no code change.
- **Design tokens** live in `styles/globals.css` (`@theme`): saperavi wine as the brand colour, one colour per listing type,
  and Noto Sans Georgian (condensed for display) paired with Manrope for Latin text and prices.

## Roadmap

**Phase 2: backend foundations**
1. Supabase project, apply `0001_initial_schema.sql`, seed categories, regions, cities and districts.
2. ~~Auth with Supabase (email + password), profiles~~ done. Next: profile editing, phone OTP, Google sign-in.
3. Swap `lib/data/listings.ts` to Supabase queries; cache with `use cache` and revalidate.
4. Search results page: full-text and trigram search, filters (category, type, city, district, price, condition), sorting, pagination.
5. Category pages and the listing detail page (gallery, seller card, similar listings).

**Phase 3: posting and accounts**
1. Multi-step "add listing" flow with image upload to Supabase Storage (resize, compress, reorder).
2. My listings: edit, mark as sold or reserved, renew, delete.
3. Persisted favorites and saved searches.

**Phase 4: trust and communication**
1. In-app messaging between buyer and seller (Supabase Realtime).
2. Reporting, moderation queue, rate limits, phone verification.
3. Automatic blocking of vehicle and real-estate content.

**Phase 5: growth**
English and Russian, SEO (sitemaps, structured data), PWA or mobile app, paid promotion of listings.
