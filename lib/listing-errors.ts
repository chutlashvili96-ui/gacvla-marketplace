import { listingFieldMessage, type ListingFieldError } from "@/lib/validation/listing";

/** User-facing text for the error codes a failed listing creation can produce. */
export function createListingErrorMessage(error: string, field?: ListingFieldError | null): string {
  if (error === "invalid") return (field && listingFieldMessage[field]) || "შეამოწმე სავალდებულო ველები.";
  if (error === "blocked") return "ეს განცხადება ვერ დაიდება: ავტომობილები, უძრავი ქონება და აკრძალული ნივთები ამ საიტზე არ გამოიქვეყნება.";
  if (error === "limit") return "დღეში ძალიან ბევრი განცხადება დადე. სცადე ხვალ.";
  if (error === "setup") return "განცხადებების ბაზა ჯერ არ არის დაყენებული. გაუშვი Supabase-ის README-ში აღწერილი მიგრაციები.";
  if (error === "login") return "შესვლის ვადა გავიდა. შედი თავიდან და სცადე ისევ.";
  return "განცხადება ვერ შეინახა. სცადე თავიდან.";
}
