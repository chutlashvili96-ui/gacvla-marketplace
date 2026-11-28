import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/layout/ComingSoon";
import { getListingById } from "@/lib/data/listings";
import { sampleListings } from "@/lib/data/sample-listings";

export function generateStaticParams() {
  return sampleListings.map((l) => ({ id: l.id }));
}

export async function generateMetadata({ params }: PageProps<"/listing/[id]">): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListingById(id);
  return { title: listing?.title };
}

export default async function ListingPage({ params }: PageProps<"/listing/[id]">) {
  const { id } = await params;
  const listing = await getListingById(id);
  if (!listing) notFound();
  return <ComingSoon title={listing.title} />;
}
