import { Fragment } from "react";
import type { BacktestReport } from "@/lib/api";
import { GateStatus, gateValue, PERIOD_TITLES } from "@/components/backtest/parts";
import styles from "./backtest.module.css";

const counts = [
  ["companies_in_size_range", "Candidate issuers"],
  ["issuer_submissions_available", "Issuer submissions available"],
  ["issuer_submissions_unavailable", "Issuer submissions missing"],
  ["issuers_with_missing_pages", "Issuers with missing pages"],
  ["submission_pages_unavailable", "Historical pages missing"],
] as const;

function displayCount(value: number | undefined) {
  return Number.isSafeInteger(value) && value! >= 0 ? value!.toLocaleString() : "Not recorded";
}

export default function EvidencePanel({ report }: { report: BacktestReport }) {
  const gates = report.readiness;
  const blocked = gates.filter((g) => g.status === "fail");
  const passed = gates.filter((g) => g.status === "pass");
  const pending = gates.filter((g) => g.status === "pending");
  const hasSecGate = gates.some((g) => g.gate === "SEC submissions coverage");
  return (
    <section className={`panel ${styles.anchor}`} id="readiness" aria-labelledby="evidence-heading">
      <h2 id="evidence-heading">Research readiness &amp; data coverage</h2>
      <p className="muted small">These are the checks recorded in this report. Even passing every research check only supports a paper-trading next step, not live trading.</p>
      <div className={styles.summary}>
        <div className={styles.stat}><strong>{blocked.length}</strong><span>Failed checks</span></div>
        <div className={styles.stat}><strong>{passed.length}</strong><span>Passed checks</span></div>
        <div className={styles.stat}><strong>{pending.length}</strong><span>Pending checks</span></div>
      </div>
      {!hasSecGate && (
        <p className={`small ${styles.warning}`}><strong>Older report:</strong> The SEC submissions completeness gate is not recorded. Its archived verdict does not establish complete SEC coverage. A new run is required to evaluate that gate.</p>
      )}
      <h3>SEC submissions by study period</h3>
      <div className={styles.coverageGrid}>
        {["A", "B"].map((key) => {
          const period = report.coverage?.[key];
          return (
            <div className={styles.coverageCard} key={key}>
              <h3>{key}: {PERIOD_TITLES[key]?.title ?? key}</h3>
              <dl>
                {counts.map(([field, name]) => (
                  <Fragment key={field}>
                    <dt className="muted">{name}</dt><dd>{displayCount(period?.[field])}</dd>
                  </Fragment>
                ))}
              </dl>
            </div>
          );
        })}
      </div>
      <p className="muted small">Unavailable submissions or pages can hide unknown offerings; successful fetches do not establish historical ticker identity or price coverage.</p>
      {([["Failed checks", blocked], ["Passed checks", passed], ["Pending checks", pending]] as const).map(([title, items]) => (
        <div key={title}>
          <h3 className="bt-sub">{title}</h3>
          {items.length ? (
            <ul className={styles.gateList}>
              {items.map((g) => (
                <li className={styles.gateCard} key={g.gate}>
                  <div className={styles.gateTop}><h3>{g.gate}</h3><GateStatus status={g.status} /></div>
                  <dl className={styles.gateValues}>
                    <div><dt>Result</dt><dd>{gateValue(g)}</dd></div>
                    <div><dt>Required</dt><dd>{g.threshold}</dd></div>
                  </dl>
                  <p className="muted small">{g.gate.startsWith("Deflated Sharpe") ? "Model-based confidence statistic for exceeding the multiple-testing Sharpe benchmark; not a probability of profit." : g.why}</p>
                </li>
              ))}
            </ul>
          ) : <p className="muted small">None recorded.</p>}
        </div>
      ))}
    </section>
  );
}
