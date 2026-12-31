import type { Metadata } from "next";

import { IS_SANDBOX } from "@/components/SandboxEmptyState";
import SubscribeForm from "@/components/SubscribeForm";
import NewsletterWorkspace from "@/components/newsletter/NewsletterWorkspace";
import { getNewsletterIssue, getNewsletterIssues, SITE_URL } from "@/lib/server-api";

// ISR: the archive gains one issue a week; 10 minutes keeps a fresh issue from lagging long.
// Rendered per request: this app runs locally, and a build-time prerender would bake in "API not reachable"
// (the API is not running during `docker build`).
export const dynamic = "force-dynamic";

// Title and description come from ./layout.tsx.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/newsletter" },
};

/**
 * Archive: server-rendered list of issue links (crawlable) plus the latest issue inline.
 * If the API is down the page still renders and the client workspace retries.
 * Keep this a server component that fetches via lib/server-api.ts. A "use client" page fetching in
 * useEffect (the older pattern for data pages) would hide the issue links from crawlers.
 * SubscribeForm is a client island ("use client" in its own file); this page stays a server component.
 */
export default async function NewsletterPage() {
  const list = await getNewsletterIssues();
  const issues = list.ok ? list.data : null;
  const latest = issues?.[0] ? await getNewsletterIssue(issues[0].id) : null;

  return (
    <main className="page wide nl">
      <div>
        <h1>Small-Cap Filing Radar</h1>
        <p className="nl-intro">
          A weekly newsletter of the week&apos;s most serious SEC filings from companies under $2B public float, dilution warnings, trading halts and
          how our forward track record is developing.
        </p>
        <p className="muted small">
          <strong>{IS_SANDBOX ? "Archive only in this developer sandbox. Live previews, new issues and subscriptions are disabled." : "Generated automatically every Monday from public SEC/FINRA/Nasdaq data."}</strong> Impersonal facts and historical statistics; every
          Edge Lab, backtest and track-record figure is historical or hypothetical. Not investment advice.
        </p>
      </div>

      <NewsletterWorkspace issues={issues} issue={latest?.ok ? latest.data : null} legacyQuery />

      {!IS_SANDBOX && <SubscribeForm />}
    </main>
  );
}
