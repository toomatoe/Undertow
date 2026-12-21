import type { Metadata } from "next";

export const metadata: Metadata = { title: "Signal Studio · Undertow", description: "Explore a structured financial signal with chronological holdout and assumed costs." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
