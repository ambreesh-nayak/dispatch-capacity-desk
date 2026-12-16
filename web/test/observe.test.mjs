import test from "node:test";
import assert from "node:assert/strict";
import {observe} from "../src/observe.mjs";

const base = Array.from({length: 6}, (_, i) => ({minute: i+1, requests: 100, errors: 1, p95Ms: 100, restarts: 0}));
const last = (changes) => [...base.slice(0, 5), {...base[5], ...changes}];

test("stable and zero-variance telemetry does not flag", () => assert.equal(observe(base).flagged, 0));
test("elevated error rate, latency and restarts each flag independently", () => {
  for (const changes of [{errors: 20}, {p95Ms: 400}, {restarts: 4}]) assert.equal(observe(last(changes)).flagged, 1);
  assert.equal(observe(last({errors: 20, p95Ms: 400, restarts: 4})).flagged, 3);
});
test("sparse traffic is not treated as a normal or degraded error/latency sample", () => {
  const result = observe(last({requests: 1, errors: 1, p95Ms: 1200}));
  assert.equal(result.limited, 2);
  assert.equal(result.flagged, 0);
});
test("sparse baseline cannot produce a request-based score", () => {
  const rows = base.map((row, i) => i === 0 ? {...row, requests: 1} : row);
  assert.equal(observe(rows).limited, 2);
});
test("malformed, overlong and out-of-order data is rejected", () => {
  for (const rows of [
    null, [], [...base, ...base], Array.from({length:62}, (_, i) => ({...base[0], minute:i})),
    last({requests: true}), last({errors: 101}), last({p95Ms: -1}), last({minute: 5}),
    last({url: "https://example.invalid"}), last({token: "not-accepted"}), last({requests:0, errors:0}),
  ]) assert.throws(() => observe(rows));
});
test("metric input is not mutated or persisted by the scorer", () => {
  const snapshot = structuredClone(base);
  const report = observe(snapshot);
  assert.deepEqual(snapshot, base);
  assert.equal(report.baselineBuckets, 5);
});
