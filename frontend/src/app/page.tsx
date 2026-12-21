import type { Metadata } from "next";
import Link from "next/link";

import KeyFindings from "@/components/home/KeyFindings";
import { insiderFinding, offeringFinding, oosFinding } from "@/components/home/findings";
import styles from "@/components/home/home.module.css";
import { getEventStudy, SITE_URL } from "@/lib/server-api";
import { STAGES } from "@/lib/workflow";

// Server-rendered landing page. The key findings are read from the API's study endpoints (1 h cache in
// server-api.ts); when the API is down or a study has not been run, each card shows a fallback sentence instead.
// Rendered per request: this app runs locally, and a build-time prerender would bake in "API not reachable"
// (the API is not running during `docker build`).
export const dynamic = "force-dynamic";

const TITLE = "Undertow · your financial research workflow";
const DESCRIPTION =
  "Undertow is a local research workspace for discovering, researching, validating and tracking financial hypotheses. It never places orders; simulations are hypothetical.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Undertow", url: "/", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
};

export default async function Home() {
  const [main, oos, insider] = await Promise.all([getEventStudy("main"), getEventStudy("oos"), getEventStudy("insider_purchases")]);
  const findings = [offeringFinding(main), oosFinding(oos), insiderFinding(insider)];

  return (
    <main className={styles.page}>
      <section className={styles.hero} aria-labelledby="hero-title">
        <span className={styles.eyebrow}>Runs locally · research only</span>
        <h1 id="hero-title">From financial information to evidence.</h1>
        <p className={styles.lead}>
          Discover a market event, investigate a signal, test it against historical data, and track hypothetical outcomes.
          Undertow puts the research workflow in one place.
        </p>
        <div className={styles.actions}>
          <Link href="/onboarding" className={styles.primary}>Get started</Link>
          <Link href="/signal-studio" className={styles.secondary}>Start a research experiment</Link>
          <Link href="/signals" className={styles.secondary}>Discover live events</Link>
        </div>
        <p className={styles.notAdvice}>
          General information about public filings and historical statistics only. Not investment advice. Simulated results are hypothetical.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="workflow">
        <div className={styles.sectionHead}>
          <h2 id="workflow">Your research workflow</h2>
          <p className="muted">Start at any stage. Each step has the relevant tools.</p>
        </div>
        <nav className={styles.quick} aria-label="Research stages">
          {STAGES.map((stage, i) => (
            <Link key={stage.id} href={stage.href}>
              <span className={styles.kicker}>STEP 0{i + 1}</span>
              <strong>{stage.label}</strong>
              <span>{stage.description}</span>
            </Link>
          ))}
        </nav>
      </section>

      <details className={styles.evidence}>
        <summary>Published evidence and working paper</summary>
        <KeyFindings findings={findings} />
        <Link href="/research/paper" className={styles.secondary}>Read the working paper</Link>
      </details>
    </main>
  );
}
