import type { Metadata } from "next";
import { RisksView } from "@/components/risks/RisksView";

export const metadata: Metadata = { title: "Portfolio risks" };

export default function RisksPage() {
  return <RisksView />;
}
