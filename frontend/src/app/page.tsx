import type { Metadata } from "next";
import Link from "next/link";

import KeyFindings from "@/components/home/KeyFindings";
import WorkflowIllustration from "@/components/home/WorkflowIllustration";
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
        <h1 id="hero-title">Test your market ideas.<br /><span>Trust the evidence.</span></h1>
        <p className={styles.lead}>
          Explore filings, test a hypothesis against unseen historical data, and understand the risks before drawing a conclusion.
        </p>
        <div className={styles.actions}>
          <Link href="/onboarding" className={styles.primary}>Start guided experiment <span aria-hidden="true">→</span></Link>
          <Link href="/signal-studio" className={styles.secondary}>Open Signal Studio</Link>
        </div>
        <div className={styles.trustLine}><span>Local by default</span><span>No paid AI required</span><span>Research only — no orders</span></div>
      </section>

      <section className={styles.section} aria-labelledby="workflow">
        <div className={styles.sectionHead}>
          <h2 id="workflow">One workspace. Four stages.</h2>
          <p className="muted">Choose a stage to explore the tools.</p>
        </div>
        <nav className={styles.quick} aria-label="Research stages">
          {STAGES.map((stage, i) => (
            <Link key={stage.id} href={stage.href}>
              <WorkflowIllustration stage={stage.id} />
              <div className={styles.stageBody}><span className={styles.kicker}>0{i + 1}</span><strong>{stage.label} <span aria-hidden="true">↗</span></strong><span>{stage.description}</span></div>
            </Link>
          ))}
        </nav>
      </section>

      <p className={styles.notAdvice}>The illustrations describe the workflow; they are not market results. Simulations are hypothetical, not investment advice.</p>
      <details className={styles.evidence}>
        <summary>Published evidence and working paper</summary>
        <KeyFindings findings={findings} />
        <Link href="/research/paper" className={styles.secondary}>Read the working paper</Link>
      </details>
    </main>
  );
}
