import { useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import { library } from "./lib/openui";

// Clearly-labelled sample so the UI can be previewed before API keys exist.
// It is NOT live data and says so on screen.
const SAMPLE_LANG = [
  'root = Stack([header, metrics, table, chart, note])',
  'header = Header("Sample scan — not live data", "Preview of the generated interface. Configure MONID_API_KEY and THESYS_API_KEY for a real scan.")',
  'metrics = MetricRow([{label: "Prize pool", value: "$2,400", hint: "sample"}, {label: "Open bounties", value: "3"}, {label: "Best fit", value: "High"}])',
  'table = BountyTable([{title: "Sample: AI video contest", prize: "$1,500", deadline: "2026-12-21", source: "Sample", fit: "high"}, {title: "Sample: logo contest", prize: "$600", deadline: "2026-12-28", source: "Sample", fit: "medium"}, {title: "Sample: writing bounty", prize: "$300", deadline: "2027-01-05", source: "Sample", fit: "low"}])',
  'chart = SignalChart("Prize pool by source (sample)", [{label: "Contests", value: 2100}, {label: "Bounties", value: 300}])',
  'note = Note("This is a labelled sample render. A real scan calls Monid discover/inspect/run, then the model answers in OpenUI Lang.")',
].join("\n");

export default function App() {
  const [signal, setSignal] = useState("AI video contest bounty");
  const [response, setResponse] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [showSample, setShowSample] = useState(true);

  async function scan() {
    setStreaming(true);
    setShowSample(false);
    setResponse("");
    setStatus("Discovering Monid tools…");
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signal }),
      });
      if (!res.ok || !res.body) {
        const text = await res.text();
        setStatus(`Scan failed: ${text.slice(0, 300)}`);
        setStreaming(false);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setResponse(acc);
      }
      setStatus("Scan complete — interface generated from live tool data.");
    } catch (err) {
      setStatus(
        `Could not reach the local server. Start it with: npm run server (${String(err)})`,
      );
    } finally {
      setStreaming(false);
    }
  }

  return (
    <main className="page">
      <h1>🎯 BountyRadar</h1>
      <p className="tagline">
        Type a bounty signal. Monid finds live data tools, runs them, and the
        model answers with a generated interface — KPI cards, a table and a
        chart — not a wall of chat text. Built with OpenUI Lang.
      </p>
      <div className="scan-bar">
        <input
          value={signal}
          onChange={(e) => setSignal(e.target.value)}
          placeholder="e.g. AI video contest bounty"
          aria-label="Bounty signal"
        />
        <button onClick={scan} disabled={streaming}>
          {streaming ? "Scanning…" : "Scan"}
        </button>
      </div>
      {status ? <p className="status">{status}</p> : null}
      {showSample ? (
        <>
          <p className="sample-badge">Sample render — not live data</p>
          <Renderer response={SAMPLE_LANG} library={library} isStreaming={false} />
        </>
      ) : (
        <Renderer
          response={response}
          library={library}
          isStreaming={streaming}
          onError={(errors) => console.warn("OpenUI render errors", errors)}
        />
      )}
    </main>
  );
}
