import type { Metadata } from "next";

export const metadata: Metadata = { title: "Local account · Undertow", description: "Sign in with an optional local Undertow profile." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
