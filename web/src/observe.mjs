// Bounded, unsupervised anomaly scoring. No network, storage, or side effects.
export const MAX_FILE_BYTES = 32_768;
const keys = ["minute", "requests", "errors", "p95Ms", "restarts"];
const max = {minute: 525_600, requests: 1_000_000, errors: 1_000_000, p95Ms: 120_000, restarts: 10_000};
const median = (xs) => {
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

function validate(raw) {
  if (!Array.isArray(raw) || raw.length < 6 || raw.length > 61) {
    throw new Error("Provide 6–61 consecutive one-minute metric buckets.");
  }
  return raw.map((row, index) => {
    if (row === null || typeof row !== "object" || Array.isArray(row) ||
        Object.keys(row).length !== keys.length || keys.some((key) => !Object.hasOwn(row, key))) {
      throw new Error("Only minute, requests, errors, p95Ms and restarts are accepted. No logs or credentials.");
    }
    if (keys.some((key) => !Number.isSafeInteger(row[key]) || row[key] < 0 || row[key] > max[key]) ||
        row.errors > row.requests || (row.requests === 0 && row.p95Ms !== 0) ||
        (index > 0 && row.minute !== raw[index - 1].minute + 1)) {
      throw new Error("Invalid counts, latency, or minute order.");
    }
    return Object.fromEntries(keys.map((key) => [key, row[key]]));
  });
}

function compare(latest, baseline, noiseFloor, minChange) {
  if (baseline.length < 5) return null;
  const center = median(baseline);
  const spread = median(baseline.map((value) => Math.abs(value - center)));
  const score = (latest - center) / Math.max(1.4826 * spread, noiseFloor);
  return {center, latest, score, flagged: score >= 3 && latest - center >= minChange};
}

export function observe(raw) {
  const rows = validate(raw);
  const recent = rows.at(-1);
  const older = rows.slice(0, -1);
  const enoughTraffic = (row) => row.requests >= 20;
  const errorRate = (row) => 100 * row.errors / row.requests;
  const signals = [
    {name: "Error rate", unit: "%", next: "Compare gateway and API errors for the affected minute.",
      result: enoughTraffic(recent) ? compare(errorRate(recent), older.filter(enoughTraffic).map(errorRate), 0.5, 1) : null},
    {name: "p95 latency", unit: "ms", next: "Compare API latency with database connection wait and CPU.",
      result: enoughTraffic(recent) ? compare(recent.p95Ms, older.filter(enoughTraffic).map((r) => r.p95Ms), 25, 50) : null},
    {name: "Pod restarts", unit: "", next: "Review restart reasons and recent rollout events in your monitoring console.",
      result: compare(recent.restarts, older.map((r) => r.restarts), 0.5, 1)},
  ];
  return {
    minute: recent.minute, requests: recent.requests, baselineBuckets: older.length, signals,
    flagged: signals.filter((signal) => signal.result?.flagged).length,
    limited: signals.filter((signal) => signal.result === null).length,
  };
}
