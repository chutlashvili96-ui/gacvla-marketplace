import { getCurrentUser } from "@/lib/auth/session";
import { getUserListings } from "@/lib/data/listings";
import type { Listing } from "@/lib/types";
import { ExchangeProposerForm } from "./ExchangeProposerForm";
import { ExchangeSketch } from "./ExchangeSketch";

/**
 * Exchange block of the home page. Signed-in users with an active listing get the working form;
 * everyone else gets the sketch whose boxes lead to signing in or adding a listing.
 */
export async function ExchangeProposer({ targets }: { targets: Listing[] }) {
  const user = await getCurrentUser();
  const own = user && !user.isSuspended ? await getUserListings(user.id) : [];
  const others = targets.filter((l) => !user || l.ownerId !== user.id);
  if (own.length && others.length) return <ExchangeProposerForm own={own} targets={others} />;
  return <ExchangeSketch example={others[0]} signedIn={Boolean(user)} />;
}
