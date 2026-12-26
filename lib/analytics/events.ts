/** Names shared by the server (flash cookie) and the browser. No personal data here. */
export const FLASH_COOKIE = "ga_event";

export const flashEvents = {
  sign_up: ["sign_up", { method: "email" }],
  login: ["login", { method: "email" }],
  listing_created: ["listing_created", {}],
  contact_chat: ["contact_click", { method: "chat" }],
} as const;

export type FlashEvent = keyof typeof flashEvents;
export type EventName = "sign_up" | "login" | "listing_created" | "listing_viewed" | "search" | "contact_click";
export type EventParams = Record<string, string | number | boolean | undefined>;
