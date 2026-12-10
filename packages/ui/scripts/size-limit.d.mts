export interface SizeMeasurement {
  name: string;
  min: number;
  gzip: number;
}

export interface SizeLimitEntry {
  min: number;
  gzip: number;
  budgetGzip: number;
}

export interface SizeComparisonRow {
  name: string;
  min: number;
  gzip: number;
  minDelta: number | null;
  gzipDelta: number | null;
  budgetGzip: number | null;
  status: "ok" | "OVER BUDGET" | "MISSING";
}

export interface SizeComparisonResult {
  ok: boolean;
  rows: SizeComparisonRow[];
  errors: string[];
  table: string;
}

export function formatKilobytes(bytes: number): string;
export function formatDelta(bytes: number): string;
export function compareSizes(
  measured: readonly SizeMeasurement[],
  limits: Readonly<Record<string, SizeLimitEntry>>,
): SizeComparisonResult;
