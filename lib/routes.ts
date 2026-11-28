import type { CategorySlug } from "@/lib/types";

/** Central route builders — keep URLs consistent and easy to localise later. */
export const routes = {
  home: "/",
  search: "/search",
  category: (slug: CategorySlug) => `/c/${slug}`,
  listing: (id: string) => `/listing/${id}`,
  newListing: "/listings/new",
  favorites: "/favorites",
  login: "/auth/login",
  register: "/auth/register",
  account: "/account",
  page: (slug: "about" | "contact" | "terms" | "privacy" | "help" | "safety") => `/${slug}`,
};
