import type { Metadata } from "next";
import Worker from "@/components/Worker";

export const metadata: Metadata = { title: "NÜLIANG · Case workers", robots: { index: false, follow: false } };

// Staff-only dashboard: cases survivors chose to share, most urgent first, and Silent SOS alerts.
export default function Page() {
  return <Worker />;
}
