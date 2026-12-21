import type { StudioReport } from "@/lib/api";
import { barGeometry } from "@/lib/study-visuals";
import styles from "./StudyEvidenceChart.module.css";

function percent(value: number | null) {
  return value === null || !Number.isFinite(value) ? "Not available" : `${value > 0 ? "+" : ""}${(value * 100).toFixed(2)}%`;
}

export default function StudyEvidenceChart({ report }: { report: StudioReport }) {
  const rows = [
    { label: "Selected events, before costs", value: report.holdout_selected.mean_excess_return },
    { label: "Selected events, after costs", value: report.holdout_selected.mean_net_excess_return },
    { label: "All events, after costs", value: report.holdout_baseline.mean_net_excess_return },
  ];
  const maxAbs = Math.max(0.0001, ...rows.map(({ value }) => value !== null && Number.isFinite(value) ? Math.abs(value) : 0));
  const net = report.holdout_selected.mean_net_excess_return;
  const verdict = net === null ? "Not enough selected observations." : net > 0 ? "Selected events exceeded the benchmark after assumed costs in this sample." : net < 0 ? "Selected events fell short of the benchmark after assumed costs." : "Selected events matched the benchmark after assumed costs.";
  return <figure className={styles.chart} aria-label="Mean excess returns in unseen holdout">
    <figcaption><h3>Did the signal beat the benchmark?</h3><p>{verdict}</p></figcaption>
    <div className={styles.axis} aria-hidden="true"><span>Below benchmark</span><span>0%</span><span>Above benchmark</span></div>
    <ul className={styles.rows}>
      {rows.map(({ label, value }) => {
        const geometry = barGeometry(value, maxAbs);
        return <li key={label}>
          <div className={styles.label}><span>{label}</span><strong>{percent(value)}</strong></div>
          <div className={styles.track} aria-hidden="true">
            {geometry && <span className={value! < 0 ? styles.loss : styles.gain} style={{ left: geometry.left + "%", width: geometry.width + "%" }} />}
          </div>
        </li>;
      })}
    </ul>
    <p className={styles.caption}>Average event return relative to the benchmark, not compounded portfolio performance. Unseen holdout only; costs are assumptions.</p>
  </figure>;
}
