export const round = (value: number) => Math.round(value * 10) / 10;

export function percentiles(values: readonly number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const at = (share: number) => round(sorted[Math.ceil(sorted.length * share) - 1] ?? 0);
  return { p50: at(0.5), p75: at(0.75), p95: at(0.95), p99: at(0.99) };
}
