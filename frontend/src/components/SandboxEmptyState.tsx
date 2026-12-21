import Link from "next/link";

export const IS_SANDBOX = process.env.NEXT_PUBLIC_SANDBOX === "true";

export default function SandboxEmptyState({ subject }: { subject: string }) {
  return <section className="panel">
    <h2>No {subject.toLowerCase()} data in this sandbox</h2>
    <p>Live filing and news ingestion is disabled here by design. Waiting will not populate this view.</p>
    <p className="muted small">Use the fictional guided experiment to explore the research workflow, or open the regular local instance for live data.</p>
    <div className="sandbox-empty-actions"><Link href="/onboarding" className="btn">Try the guided experiment</Link><Link href="/signal-studio" className="btn">Open Signal Studio</Link></div>
  </section>;
}
