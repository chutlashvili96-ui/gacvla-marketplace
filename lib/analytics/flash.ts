import "server-only";
import { cookies } from "next/headers";
import { FLASH_COOKIE, type FlashEvent } from "./events";

/**
 * For actions that end in a redirect: leaves a one-minute note for the browser that the
 * action succeeded. The browser reads it once, deletes it, and sends it only with consent.
 */
export async function flashAnalyticsEvent(event: FlashEvent) {
  (await cookies()).set(FLASH_COOKIE, event, { path: "/", maxAge: 60, sameSite: "lax" });
}
