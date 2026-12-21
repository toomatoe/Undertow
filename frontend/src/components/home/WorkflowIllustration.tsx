import styles from "./home.module.css";

export default function WorkflowIllustration({ stage }: { stage: string }) {
  return <svg className={styles.illustration} viewBox="0 0 240 118" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeWidth=".7" opacity=".18">
      {[20, 45, 70, 95].map(y => <path key={y} d={`M12 ${y}H228`} />)}
      {[40, 80, 120, 160, 200].map(x => <path key={x} d={`M${x} 8V108`} />)}
    </g>
    <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {stage === "discover" && <>
        <rect x="65" y="13" width="110" height="91" rx="7" /><path d="M79 32h57m-57 12h82m-82 12h68m-68 12h48m-48 12h68" opacity=".6" />
        <circle cx="166" cy="73" r="20" fill="var(--panel)" /><path d="m158 73 5 5 10-12" stroke="var(--accent)" />
      </>}
      {stage === "research" && <>
        <path d="M27 93H213M27 20V93" opacity=".5" />
        {[[40,75],[63,80],[80,61],[104,67],[119,52],[135,39],[152,46],[179,26],[196,32]].map(([x,y]) => <circle key={x} cx={x} cy={y} r="3.6" fill="var(--panel)" />)}
        <path d="M33 83 207 25" strokeDasharray="5 4" stroke="var(--accent)" />
      </>}
      {stage === "validate" && <>
        <path d="M30 59H210" opacity=".65" strokeDasharray="3 3" />
        <rect x="55" y="22" width="25" height="37" rx="2" fill="var(--panel-2)" />
        <rect x="107" y="59" width="25" height="25" rx="2" fill="var(--panel-2)" />
        <rect x="160" y="59" width="25" height="41" rx="2" stroke="var(--accent)" fill="var(--panel-2)" />
      </>}
      {stage === "track" && <>
        <path d="M23 88 H217" opacity=".5" />
        <path d="m25 86 20-12 20 7 21-24 26 11 19-18 24 8 21-22 27 4" stroke="var(--accent)" />
        <path d="M25 86l20-4 20-6 21 4 26-11 19 6 24-11 21 4 27-12" strokeDasharray="4 4" opacity=".6" />
      </>}
    </g>
  </svg>;
}
