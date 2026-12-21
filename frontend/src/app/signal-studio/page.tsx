"use client";

import { useState } from "react";
import { api, type StudioReport, type StudioSummary } from "@/lib/api";
import styles from "./studio.module.css";

const HEADER = "security_id,ticker,decision_at,available_at,outcome_at,feature,asset_return,benchmark_return";
const EXAMPLE_CUTOFF = "2025-02-20T00:00:00Z";

function exampleCsv() {
  const rows = [HEADER];
  for (let i = 0; i < 80; i++) {
    const when = (offset: number) => new Date(Date.UTC(2025, 0, 1 + i + offset)).toISOString();
    const x = i % 8;
    rows.push(["demo-" + i % 5, "DEMO" + i % 5, when(0), when(-1), when(1), x,
      (x >= 4 ? 0.02 : -0.01) + (i % 3 - 1) * 0.005, 0.001].join(","));
  }
  return rows.join("\n");
}

const pct = (x: number | null) => x === null ? "—" : (x * 100).toFixed(2) + "%";

function Metrics({ title, value }: { title: string; value: StudioSummary }) {
  return <section className={styles.card}>
    <h3>{title}</h3>
    <dl className={styles.metrics}>
      <div><dt>Events / distinct securities</dt><dd>{value.events} / {value.securities}</dd></div>
      <div><dt>Mean asset return</dt><dd>{pct(value.mean_asset_return)}</dd></div>
      <div><dt>Mean return vs benchmark</dt><dd>{pct(value.mean_excess_return)}</dd></div>
      <div><dt>After assumed costs</dt><dd>{pct(value.mean_net_excess_return)}</dd></div>
      <div><dt>Positive after-cost excess</dt><dd>{pct(value.positive_net_fraction)}</dd></div>
    </dl>
  </section>;
}

export default function SignalStudio() {
  const [csv, setCsv] = useState("");
  const [cutoff, setCutoff] = useState(EXAMPLE_CUTOFF);
  const [bps, setBps] = useState(150);
  const [demo, setDemo] = useState(false);
  const [report, setReport] = useState<StudioReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function reset() { setReport(null); setError(""); }
  async function run(e: React.FormEvent) {
    e.preventDefault(); reset(); setBusy(true);
    try {
      setReport(await api.signalStudio({ csv, holdout_start: cutoff, cost_bps: bps }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed.");
    } finally { setBusy(false); }
  }
  function download() {
    if (!report) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...report, synthetic_example: demo }, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = "undertow-signal-study.json"; link.click();
    URL.revokeObjectURL(url);
  }
  return <main className={styles.page}>
    <header className={styles.hero}>
      <span className={styles.eyebrow}>LOCAL RESEARCH · NO PAID AI · NO ORDERS</span>
      <h1>Signal Studio</h1>
      <p>Test whether a numeric indicator carried information that was usable at the time. Train a tiny, explainable model on older observations and judge it on later data it has never seen.</p>
    </header>
    <form onSubmit={run} className={styles.card}>
      <h2>1. Curate your dataset</h2>
      <p>One observation per security and decision time. Use a stable security ID (not a ticker), historically available features, and adjusted asset and benchmark returns expressed as decimals. Supply only the columns below. A current list of index members is not historical membership.</p>
      <code className={styles.schema}>{HEADER}</code>
      <div className={styles.actions}>
        <button type="button" disabled={busy} onClick={() => { reset(); setCsv(exampleCsv()); setCutoff(EXAMPLE_CUTOFF); setDemo(true); }}>Load fictional example</button>
        <label>Import CSV <input type="file" accept=".csv,text/csv" disabled={busy} onChange={async e => {
          const f = e.target.files?.[0]; if (!f) return;
          reset(); setDemo(false); setCsv("");
          if (f.size > 1_000_000) { setError("Choose a CSV smaller than 1 MB."); return; }
          try { setCsv(await f.text()); } catch { setError("Could not read the file."); }
        }} /></label>
      </div>
      <label htmlFor="csv">CSV observations (up to 1 MB / 10,000 rows)</label>
      <textarea id="csv" rows={7} value={csv} disabled={busy} placeholder={HEADER} onChange={e => { setCsv(e.target.value); setDemo(false); reset(); }} />
      {demo && <p className={styles.note}>Synthetic example only: the feature is deliberately predictive. It is not market data or evidence of profitability.</p>}
      <h2>2. Fix the test before running it</h2>
      <div className={styles.settings}>
        <label>Holdout starts (ISO 8601, UTC)<input required value={cutoff} disabled={busy} onChange={e => { setCutoff(e.target.value); reset(); }} /></label>
        <label>Round-trip cost (basis points)<input required type="number" min={0} max={1000} step="any" value={bps} disabled={busy} onChange={e => { setBps(e.target.valueAsNumber); reset(); }} /></label>
      </div>
      <p className={styles.note}>100 basis points = 1%. Training observations with unresolved outcomes at the cutoff are removed. The model selects one side of a median split using training data only.</p>
      <button className={styles.primary} type="submit" disabled={busy || !csv.trim() || !Number.isFinite(bps)}>{busy ? "Evaluating…" : "Run exploratory study"}</button>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </form>
    {report && <section className={styles.results} aria-live="polite">
      <div className={styles.card}>
        <h2>3. Inspect results</h2>
        <p className={styles.note}>{demo ? "Fictional example. " : ""}Exploratory only; not a portfolio simulation or financial advice.</p>
        <p>Training selected the rule <strong>feature {report.rule.direction === "at_or_above" ? "≥" : "<"} {report.rule.threshold.toPrecision(6)}</strong>.</p>
        <p>{report.train_rows} training, {report.holdout_rows} holdout, {report.purged_rows} unresolved rows excluded. {report.identities} stable IDs, {report.renamed_identities} with ticker changes, {report.reused_tickers} reused ticker labels.</p>
        <button type="button" onClick={download}>Download evidence summary</button>
      </div>
      <div className={styles.comparison}>
        <Metrics title="Training, selected" value={report.training_selected} />
        <Metrics title="Unseen holdout, selected" value={report.holdout_selected} />
        <Metrics title="Unseen holdout, all events" value={report.holdout_baseline} />
      </div>
      <section className={styles.card}>
        <h3>Limits and data checks</h3><ul>{report.warnings.map(w => <li key={w}>{w}</li>)}</ul>
        <p className={styles.note}>Data fingerprint: <code>{report.data_sha256}</code></p>
      </section>
    </section>}
  </main>;
}
