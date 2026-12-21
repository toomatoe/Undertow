import Link from "next/link";

export const IS_SANDBOX = process.env.NEXT_PUBLIC_SANDBOX === "true";

export default function SandboxEmptyState({ subject }: { subject: string }) {
  return <section className="panel">
    <h2>{subject} is empty in this sandbox</h2>
    <p>Live filing and news ingestion is disabled here by design. Waiting will not populate this view.</p>
    <p className="muted small">Use the fictional guided experiment to explore the research workflow, or open the regular local instance for live data.</p>
    <p><Link href="/onboarding">Try the guided experiment</Link>{" · "}<Link href="/signal-studio">Open Signal Studio</Link></p>
  </section>;
}
