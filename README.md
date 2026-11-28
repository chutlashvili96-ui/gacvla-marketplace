# გაცვლა-გამოცვლა

**იყიდე • გაყიდე • გაცვალე • გააჩუქე**

A classifieds marketplace for Georgia: sell, buy, exchange, give away, post wanted items and offer services.
Vehicles and real estate are excluded by design.

Stack: Next.js 16 (App Router), TypeScript, Tailwind CSS v4. Supabase/PostgreSQL arrives in Phase 2.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build + type check
npm run start      # serve the production build
npm run lint
```

## Status: Phase 1 (frontend and visual identity)

- Responsive homepage: header with category menu, hero search, category grid, recent listings,
  popular listings (scrolling row), nearby listings with a district filter, free items, a post-an-ad banner and the footer.
- Reusable listing card with the type badge (იყიდება / იცვლება / უფასოა / ვეძებ), price in GEL, location, date and a favorite button.
- Georgian UI with every string in `src/lib/i18n/dictionaries/ka.ts`, ready for `en` and `ru`.
- 28 realistic sample listings in `src/lib/data/sample-listings.ts`.

**Not implemented yet, on purpose:** authentication, posting, search results, listing detail pages and persisted favorites.
Those routes show an honest "ეს გვერდი ჯერ მზადდება" page. The favorite button toggles on screen only.
Listings have no real photos yet, so cards show a category illustration until uploads exist.

See `docs/ARCHITECTURE.md` for the structure and the roadmap.
