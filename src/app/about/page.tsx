import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "ჩვენ შესახებ" };

export default function Page() {
  return <ComingSoon title="ჩვენ შესახებ" />;
}
