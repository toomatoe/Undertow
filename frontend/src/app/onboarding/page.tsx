"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type StudioReport } from "@/lib/api";
import { accounts, markLocalOnboarding, ONBOARDING_KEY, type AccountSession } from "@/lib/accounts";
import { exampleCsv, EXAMPLE_CUTOFF } from "@/lib/studio-example";
import styles from "./flow.module.css";

const STEPS = ["Discover", "Research", "Validate", "Track"];
const percent = (num: number | null) => num === null ? "Not available" : (num * 100).toFixed(2) + "%";

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [session, setSession] = useState<AccountSession | null>(null);
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<StudioReport | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    try { setComplete(localStorage.getItem(ONBOARDING_KEY) === "complete"); } catch {}
    accounts.session().then(s => {
      if (!alive) return;
      setSession(s);
      if (s.account) setComplete(s.account.onboarding_complete);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  async function practice() {
    setBusy(true); setError("");
    try { setReport(await api.signalStudio({ csv: exampleCsv(), holdout_start: EXAMPLE_CUTOFF, cost_bps: 150 })); }
    catch (e) { setError(e instanceof Error ? e.message : "Practice study is unavailable."); }
    finally { setBusy(false); }
  }
  async function finish() {
    setBusy(true); setError("");
    try {
      if (session?.account) setSession(await accounts.complete());
      else markLocalOnboarding();
      setComplete(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save onboarding."); }
    finally { setBusy(false); }
  }
  return <main className={styles.page}>
    <span className={styles.eyebrow}>Guided first run · 4 steps</span>
    <h1>{complete ? "Your research workspace" : "Get started with Undertow"}</h1>
    <p className={styles.lead}>Learn the research workflow by testing an entirely fictional financial indicator. No portfolio, real money or brokerage is involved.</p>
    {complete ? <section className={styles.card}>
      <h2>You&apos;re ready to explore.</h2><p>The guide is saved {session?.account ? "to your local account." : "in this browser."}</p>
      <Link className={styles.button} href="/signal-studio">Open Signal Studio</Link>
      <Link href="/signals">Discover live filings</Link>
      <button type="button" onClick={() => { setComplete(false); setStep(0); setReport(null); }}>Replay guide</button>
    </section> : <>
      <ol className={styles.steps}>{STEPS.map((label, i) => <li key={label} aria-current={i === step ? "step" : undefined} className={i === step ? styles.current : undefined}>{i + 1}. {label}</li>)}</ol>
      <section className={styles.card}>
        {step === 0 && <><h2>1. Find a question</h2><p>Company filings can flag changes such as share offerings, insider purchases or auditor changes. They are clues, not predictions.</p><p>For practice, imagine a numeric indicator from a fictional filing. We will ask whether it distinguishes later returns.</p><Link href="/signals">Explore actual filings separately</Link></>}
        {step === 1 && <><h2>2. Define the experiment</h2><p>We use 80 invented observations, stable security IDs, decision timestamps, feature availability and future outcomes. Any information that wasn&apos;t available when the decision happened is invalid.</p><p>Older resolved outcomes train the model. Later outcomes are held aside. Assume a 1.5% cost for illustration.</p><button type="button" className={styles.button} disabled={busy} onClick={practice}>{busy ? "Running…" : report ? "Run again" : "Run fictional study"}</button>{report && <p role="status">Practice run complete: {report.train_rows} training and {report.holdout_rows} holdout observations.</p>}</>}
        {step === 2 && <><h2>3. Read the evidence</h2><p>Compare the selected unseen events to all unseen events after costs. Small samples, overlapping positions and biased data can invalidate an apparent edge.</p>{report && <div className={styles.metrics}><div><span>Selected unseen events</span><strong>{percent(report.holdout_selected.mean_net_excess_return)}</strong></div><div><span>Unfiltered unseen events</span><strong>{percent(report.holdout_baseline.mean_net_excess_return)}</strong></div></div>}<p className={styles.disclaimer}>Fictional demonstration only. The model is an exploratory baseline, not a verified trading strategy.</p></>}
        {step === 3 && <><h2>4. Track what happens next</h2><p>Use the journal and hypothetical portfolio to see how research behaves after you define it. A historical result is not a guarantee of future performance.</p><Link href="/track-record">Explore the forward journal</Link><button type="button" disabled={busy} className={styles.button} onClick={finish}>Finish guide</button></>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <div className={styles.actions}>
          {step > 0 && <button type="button" disabled={busy} onClick={() => { setStep(step - 1); setError(""); }}>Back</button>}
          {step < 3 && <button type="button" disabled={busy || (step === 1 && !report)} onClick={() => { setStep(step + 1); setError(""); }}>Next</button>}
          <Link href="/">Exit guide</Link>
        </div>
      </section>
    </>}
    {!session?.account && <Link href="/account">Sign in or create a local account (optional)</Link>}
  </main>;
}
