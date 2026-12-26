import type { ErrorEvent } from "@sentry/nextjs";

/** Removes personal data from an error report before it leaves the app. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user;
  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
    delete event.request.query_string;
    // Query strings can hold search words or coordinates ("near me").
    if (event.request.url) event.request.url = event.request.url.split("?")[0];
  }
  delete event.contexts?.geo;
  return event;
}

/** Shared by the browser, server and edge setups. Errors only: no tracing, no session recording. */
export const sentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  sendDefaultPii: false,
  tracesSampleRate: 0,
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  beforeSend: scrubEvent,
  // Chromium skipped the page animation; the page itself still updates. React silences the bare
  // message only, not this variant with a reason appended.
  ignoreErrors: [/Transition was aborted because of invalid state\. Prepaint layout check failed/],
};
