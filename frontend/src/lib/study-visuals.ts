export function barGeometry(value: number | null, maxAbs: number) {
  if (value === null || !Number.isFinite(value)) return null;
  const width = Math.min(50, Math.abs(value) / Math.max(maxAbs, Number.EPSILON) * 50);
  return { left: value < 0 ? 50 - width : 50, width };
}

export function elapsedLabel(started: string, now: number) {
  const start = Date.parse(started);
  if (!Number.isFinite(start)) return "Elapsed time unavailable";
  const seconds = Math.max(0, Math.floor((now - start) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  return hours ? `${hours}h ${minutes}m elapsed` : `${minutes}m ${seconds % 60}s elapsed`;
}
