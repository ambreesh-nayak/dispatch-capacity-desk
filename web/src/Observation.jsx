import React, {useState} from "react";
import {MAX_FILE_BYTES, observe} from "./observe.mjs";
import demo from "./demo-telemetry.json";

const display = (n) => n.toLocaleString(undefined, {maximumFractionDigits: 1});

export default function Observation() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  function show(raw) {
    setError("");
    setReport(observe(raw));
  }
  async function read(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setReading(true);
    setReport(null);
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error("Choose a JSON file no larger than 32 KiB.");
      let raw;
      try {raw = JSON.parse(await file.text());}
      catch {throw new Error("The selected file is not valid JSON.");}
      show(raw);
    } catch (e) {
      setError(e.message);
    } finally {
      setReading(false);
    }
  }
  return <section aria-labelledby="observe-heading">
    <h2 id="observe-heading">AIOps observation</h2>
    <p>Compare one minute of synthetic metrics to its recent baseline. This read-only view flags unusual behavior; it does not diagnose causes or restart anything. Imported files stay in this browser tab.</p>
    <button type="button" disabled={reading} onClick={() => show(demo)}>Try degraded synthetic metrics</button>
    <label>Or select a metric snapshot (JSON, up to 32 KiB)
      <input type="file" accept=".json,application/json" disabled={reading} onChange={read}/>
    </label>
    <p role="status">{error || (report && `Minute ${report.minute}: ${report.flagged} signal(s) flagged, ${report.limited} with insufficient data.`)}</p>
    {report && <ul>{report.signals.map(({name, unit, result, next}) => <li key={name}>
      <strong>{name}: </strong>{!result ? "Not enough comparable request volume." :
        <>{display(result.latest)}{unit} vs baseline {display(result.center)}{unit}. {result.flagged ? `Unusual. ${next}` : "No unusual increase detected."}</>}
    </li>)}</ul>}
  </section>;
}
