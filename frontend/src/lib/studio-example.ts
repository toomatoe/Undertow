export const HEADER = "security_id,ticker,decision_at,available_at,outcome_at,feature,asset_return,benchmark_return";
export const EXAMPLE_CUTOFF = "2025-02-20T00:00:00Z";

export function exampleCsv() {
  const rows = [HEADER];
  for (let i = 0; i < 80; i++) {
    const when = (offset: number) => new Date(Date.UTC(2025, 0, 1 + i + offset)).toISOString();
    const x = i % 8;
    rows.push(["demo-" + i % 5, "DEMO" + i % 5, when(0), when(-1), when(1), x,
      (x >= 4 ? 0.02 : -0.01) + (i % 3 - 1) * 0.005, 0.001].join(","));
  }
  return rows.join("\n");
}
