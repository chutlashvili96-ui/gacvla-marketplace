# Google Analytics 4

Measurement ID `G-P4G5JT1B53` (override with `NEXT_PUBLIC_GA_MEASUREMENT_ID`; empty = off).
gtag.js is loaded by `lib/analytics/client.ts`, and only after the visitor accepts the banner.

## Required setting in Google Analytics
Admin → Data streams → the web stream → **Enhanced measurement: switch it off** (at least
"Page changes based on browser history events", "Site search" and "Form interactions").
Otherwise page views are counted twice and raw addresses can reach Google.
Also leave Google signals off.

## Events
| Event | When | Parameters |
|---|---|---|
| `page_view` | each page, once | sanitized address |
| `sign_up` | a new account was created | `method` |
| `login` | password sign-in succeeded | `method` |
| `listing_created` | the listing was saved (and not undone) | `listing_type`, `category`, `photo_count` |
| `listing_viewed` | a live listing loaded (not the owner or an admin) | `listing_id`, `listing_type`, `category` |
| `search` | results loaded for words or filters (page 1) | `has_query`, `results_count`, `listing_type`, `category`, `city` |
| `contact_click` | first chat message sent, or WhatsApp/Telegram clicked | `method`, `listing_id` (links only) |

Typed search words are never sent. Mark events as key events in GA if wanted.

## Testing in Realtime
1. Open the site in a private window with ad blockers off; accept the banner.
2. In GA open Reports → Realtime, or Admin → DebugView with the Google Tag Assistant connected.
3. Move between pages, search, open a listing that is not yours, sign up, sign in, post a
   listing, message an owner. Each should appear once.
4. DevTools → Network, filter `collect`: each `en=` value is one event. Before accepting,
   there must be no request to googletagmanager.com or google-analytics.com.
