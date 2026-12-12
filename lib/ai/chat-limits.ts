/** Chat limits shared by the browser and the server. Kept free of imports so the browser bundle stays small. */

/** The bot remembers the last 16 messages of a conversation (it used to be 8). */
export const CHAT_MAX_MESSAGES = 16;
/** Longest message the browser may send; bot replies (up to CHAT_MAX_REPLY) are sent back as history, so it must fit them. */
export const CHAT_MAX_TEXT = 1400;
/** What the person may type into the box. */
export const CHAT_MAX_INPUT = 800;
export const CHAT_MAX_REPLY = 1400;
export const CHAT_LISTING_COUNT = 4;

/** One search result shown as a small card in the chat. */
export interface ChatListing { id: string; title: string; meta: string; image: string | null }
