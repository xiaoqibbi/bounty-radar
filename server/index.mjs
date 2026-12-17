// BountyRadar server: Monid discover -> inspect -> run, then stream
// OpenUI Lang from the Thesys Gateway. Keys come from the environment only.
//   MONID_API_KEY   - https://app.monid.ai/access/api-keys
//   THESYS_API_KEY  - OpenUI Gateway key (npx @openuidev/cli generate-api-key)
import { createServer } from "node:http";

const PORT = 8787;
const MONID_API = "https://api.monid.ai";
const GATEWAY = "https://api.thesys.dev/v1";

async function monid(path, options = {}) {
  const key = process.env.MONID_API_KEY;
  if (!key) throw new Error("MONID_API_KEY is not set on the server");
  const res = await fetch(`${MONID_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Monid ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// NOTE: endpoint paths follow the Monid CLI's documented workflow
// (discover / inspect / run / runs). Verify against https://docs.monid.ai
// with a real key; discover+inspect are free, run is billed per call.
async function scanWithMonid(signal) {
  const discovered = await monid(
    `/v1/discover?q=${encodeURIComponent(signal)}&limit=5`,
  );
  const endpoints = discovered?.endpoints ?? discovered?.results ?? [];
  if (!Array.isArray(endpoints) || endpoints.length === 0) {
    return { signal, endpoints: [], runs: [] };
  }
  const runs = [];
  for (const ep of endpoints.slice(0, 2)) {
    const provider = ep.provider;
    const endpoint = ep.endpoint ?? ep.path;
    if (!provider || !endpoint) continue;
    const inspected = await monid(
      `/v1/inspect?provider=${encodeURIComponent(provider)}&endpoint=${encodeURIComponent(endpoint)}`,
    );
    runs.push({ provider, endpoint, inspected });
    // Running an endpoint spends balance, so it only happens when the
    // operator explicitly opts in with MONID_ALLOW_RUN=1.
    if (process.env.MONID_ALLOW_RUN === "1") {
      const run = await monid(`/v1/run`, {
        method: "POST",
        body: JSON.stringify({ provider, endpoint, input: { query: signal } }),
      });
      runs[runs.length - 1].run = run;
    }
  }
  return { signal, endpoints, runs };
}

async function streamOpenUiLang(signal, toolData, res) {
  const key = process.env.THESYS_API_KEY;
  if (!key) throw new Error("THESYS_API_KEY is not set on the server");
  // The system prompt is generated from the component library in
  // src/lib/openui.tsx (library.prompt()). For the demo server we accept
  // it via env or fall back to a minimal instruction; production should
  // serialize the library spec with the OpenUI CLI.
  const systemPrompt =
    process.env.OPENUI_SYSTEM_PROMPT ||
    "Answer only in OpenUI Lang using Stack, Header, MetricRow, BountyTable, SignalChart and Note components. Root must be Stack. Only use rows present in the tool data; never invent bounties.";
  const upstream = await fetch(`${GATEWAY}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.THESYS_MODEL || "openai/gpt-6.2-sol",
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `Signal: ${signal}\n\nTool data (Monid):\n${JSON.stringify(toolData).slice(0, 12000)}`,
        },
      ],
    }),
  });
  if (!upstream.ok || !upstream.body) {
    throw new Error(`Gateway -> ${upstream.status}: ${(await upstream.text()).slice(0, 300)}`);
  }
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") continue;
      try {
        const chunk = JSON.parse(payload);
        const delta = chunk?.choices?.[0]?.delta?.content;
        if (delta) res.write(delta);
      } catch {
        // ignore keep-alive lines
      }
    }
  }
}

createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/api/scan") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", async () => {
      try {
        const { signal } = JSON.parse(body || "{}");
        if (!signal) throw new Error("signal is required");
        const toolData = await scanWithMonid(String(signal));
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
        await streamOpenUiLang(String(signal), toolData, res);
        res.end();
      } catch (err) {
        if (!res.headersSent) res.writeHead(500, { "Content-Type": "text/plain" });
        res.end(String(err?.message ?? err));
      }
    });
    return;
  }
  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("not found");
}).listen(PORT, () => {
  console.log(`BountyRadar server on http://localhost:${PORT}`);
  console.log(
    `MONID_API_KEY ${process.env.MONID_API_KEY ? "set" : "MISSING"}, THESYS_API_KEY ${process.env.THESYS_API_KEY ? "set" : "MISSING"}`,
  );
});
