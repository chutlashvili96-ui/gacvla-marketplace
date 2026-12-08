import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry-options";

Sentry.init({ ...sentryOptions, beforeBreadcrumb: (b) => (b.category === "ui.input" ? null : b) });

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
