import type { Metadata } from "next";

export const metadata: Metadata = { title: "Guided onboarding · Undertow", description: "Explore a fictional financial research experiment." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
