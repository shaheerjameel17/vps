// Pure size-budget comparison and markdown table formatting for `pnpm size`
// (Linear PLT-89 B1, ADR-013 §4, audit A-14).

/** Formats bytes as kB (base 1000, matching Vite/Rollup output). */
export function formatKilobytes(bytes) {
  return `${(bytes / 1000).toFixed(1)} kB`;
}

/** Formats a byte delta with an explicit sign (`+1.2 kB`, `-0.4 kB`, `0.0 kB`). */
export function formatDelta(bytes) {
  const kb = bytes / 1000;
  if (Math.abs(kb) < 0.05) return "0.0 kB";
  return `${kb > 0 ? "+" : ""}${kb.toFixed(1)} kB`;
}

/**
 * Compares measured bundle sizes against recorded baselines and gzip budgets.
 * @param {Array<{ name: string; min: number; gzip: number }>} measured
 * @param {Record<string, { min: number; gzip: number; budgetGzip: number }>} limits
 */
export function compareSizes(measured, limits) {
  const errors = [];
  const rows = [];
  const seen = new Set();

  for (const entry of measured) {
    seen.add(entry.name);
    const limit = limits[entry.name];
    if (!limit) {
      errors.push(
        `Missing size-limit.json entry for "${entry.name}". Add recorded min, gzip and budgetGzip values.`,
      );
      rows.push({
        name: entry.name,
        min: entry.min,
        gzip: entry.gzip,
        minDelta: null,
        gzipDelta: null,
        budgetGzip: null,
        status: "MISSING",
      });
      continue;
    }

    const minDelta = entry.min - limit.min;
    const gzipDelta = entry.gzip - limit.gzip;
    const overBudget = entry.gzip > limit.budgetGzip;
    if (overBudget) {
      const overBy = entry.gzip - limit.budgetGzip;
      errors.push(
        `${entry.name}: gzip ${formatKilobytes(entry.gzip)} exceeds budget ${formatKilobytes(limit.budgetGzip)} (+${formatKilobytes(overBy)}). Raise budgetGzip in packages/ui/size-limit.json if the growth is intentional.`,
      );
    }

    rows.push({
      name: entry.name,
      min: entry.min,
      gzip: entry.gzip,
      minDelta,
      gzipDelta,
      budgetGzip: limit.budgetGzip,
      status: overBudget ? "OVER BUDGET" : "ok",
    });
  }

  for (const name of Object.keys(limits)) {
    if (!seen.has(name)) {
      errors.push(
        `Entry "${name}" is listed in size-limit.json but was not measured by size.mjs.`,
      );
    }
  }

  const lines = [
    "| @vps/ui | min | gzip | change (gzip) | budget (gzip) | status |",
    "| -- | -- | -- | -- | -- | -- |",
    ...rows.map((r) => {
      const change = r.gzipDelta === null ? "—" : formatDelta(r.gzipDelta);
      const budget = r.budgetGzip === null ? "—" : formatKilobytes(r.budgetGzip);
      return `| ${r.name} | ${formatKilobytes(r.min)} | ${formatKilobytes(r.gzip)} | ${change} | ${budget} | ${r.status} |`;
    }),
  ];

  return {
    ok: errors.length === 0,
    rows,
    errors,
    table: lines.join("\n"),
  };
}
