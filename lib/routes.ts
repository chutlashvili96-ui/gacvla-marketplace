import type { CategorySlug } from "@/lib/types";

/** Central route builders — keep URLs consistent and easy to localise later. */
export const routes = {
  home: "/",
  search: "/search",
  category: (slug: CategorySlug) => `/c/${slug}`,
  listing: (id: string) => `/listing/${id}`,
  editListing: (id: string) => `/listing/${id}/edit`,
  newListing: "/listings/new",
  favorites: "/favorites",
  login: "/auth/login",
  register: "/auth/register",
  forgotPassword: "/auth/forgot-password",
  updatePassword: "/auth/update-password",
  checkEmail: "/auth/check-email",
  /** Login page that returns the user to `next` afterwards. */
  loginThen: (next: string) => `/auth/login?next=${encodeURIComponent(next)}`,
  account: "/account",
  admin: "/admin",
  adminListings: "/admin/listings",
  adminUser: (id: string) => `/admin/users/${encodeURIComponent(id)}`,
  page: (slug: "about" | "contact" | "terms" | "privacy" | "help" | "safety") => `/${slug}`,
};
