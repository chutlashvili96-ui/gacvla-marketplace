import { Container } from "@/components/ui/Container";

export default function Loading() {
  return (
    <Container className="min-h-[130svh] py-10" aria-busy="true">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-mist" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-56 animate-pulse rounded-2xl bg-mist" />)}
      </div>
    </Container>
  );
}
