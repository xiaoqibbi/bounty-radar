import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod/v4";
import type { ReactNode } from "react";

// BountyRadar component library: the only UI the model may emit.
// The model writes OpenUI Lang; the Renderer maps it to these components.

const Stack = defineComponent({
  name: "Stack",
  description: "Vertical layout container. Root of every response.",
  props: z.object({
    children: z.array(z.any()).describe("Child components, top to bottom"),
  }),
  component: ({ props }: { props: { children?: ReactNode[] } }) => (
    <div className="stack">{props.children}</div>
  ),
});

const Header = defineComponent({
  name: "Header",
  description: "Page header with a title and a one-line summary of the scan.",
  props: z.object({
    title: z.string().describe("Short title, e.g. the signal scanned"),
    subtitle: z.string().describe("One-line summary of what was found"),
  }),
  component: ({ props }: { props: { title: string; subtitle: string } }) => (
    <header className="card header">
      <h2>{props.title}</h2>
      <p>{props.subtitle}</p>
    </header>
  ),
});

const MetricRow = defineComponent({
  name: "MetricRow",
  description: "Row of KPI cards: total prize pool, open bounties, best fit, deadline pressure.",
  props: z.object({
    metrics: z
      .array(
        z.object({
          label: z.string(),
          value: z.string(),
          hint: z.string().optional(),
        }),
      )
      .describe("2-4 KPI metrics"),
  }),
  component: ({
    props,
  }: {
    props: { metrics: { label: string; value: string; hint?: string }[] };
  }) => (
    <div className="metric-row">
      {props.metrics.map((m, i) => (
        <div className="card metric" key={i}>
          <div className="metric-label">{m.label}</div>
          <div className="metric-value">{m.value}</div>
          {m.hint ? <div className="metric-hint">{m.hint}</div> : null}
        </div>
      ))}
    </div>
  ),
});

const BountyTable = defineComponent({
  name: "BountyTable",
  description: "Table of bounties found, best fit first. Never invent rows: only real results from tool data.",
  props: z.object({
    rows: z
      .array(
        z.object({
          title: z.string(),
          prize: z.string(),
          deadline: z.string(),
          source: z.string(),
          fit: z.enum(["high", "medium", "low"]),
          url: z.string().optional(),
        }),
      )
      .describe("Bounty rows from real tool results"),
  }),
  component: ({
    props,
  }: {
    props: {
      rows: {
        title: string;
        prize: string;
        deadline: string;
        source: string;
        fit: "high" | "medium" | "low";
        url?: string;
      }[];
    };
  }) => (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>Bounty</th>
            <th>Prize</th>
            <th>Deadline</th>
            <th>Source</th>
            <th>Fit</th>
          </tr>
        </thead>
        <tbody>
          {props.rows.map((r, i) => (
            <tr key={i}>
              <td>
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {r.title}
                  </a>
                ) : (
                  r.title
                )}
              </td>
              <td>{r.prize}</td>
              <td>{r.deadline}</td>
              <td>{r.source}</td>
              <td>
                <span className={`fit fit-${r.fit}`}>{r.fit}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ),
});

const SignalChart = defineComponent({
  name: "SignalChart",
  description: "Simple bar chart, e.g. prize pool by source or bounties by deadline week.",
  props: z.object({
    title: z.string(),
    bars: z.array(z.object({ label: z.string(), value: z.number() })),
  }),
  component: ({
    props,
  }: {
    props: { title: string; bars: { label: string; value: number }[] };
  }) => {
    const max = Math.max(1, ...props.bars.map((b) => b.value));
    return (
      <div className="card chart">
        <h3>{props.title}</h3>
        {props.bars.map((b, i) => (
          <div className="bar-row" key={i}>
            <span className="bar-label">{b.label}</span>
            <div className="bar-track">
              <div
                className="bar-fill"
                style={{ width: `${Math.round((b.value / max) * 100)}%` }}
              />
            </div>
            <span className="bar-value">{b.value}</span>
          </div>
        ))}
      </div>
    );
  },
});

const Note = defineComponent({
  name: "Note",
  description: "A short insight or next-step recommendation.",
  props: z.object({
    text: z.string().describe("One or two sentences"),
  }),
  component: ({ props }: { props: { text: string } }) => (
    <div className="card note">{props.text}</div>
  ),
});

export const library = createLibrary({
  root: "Stack",
  components: [Stack, Header, MetricRow, BountyTable, SignalChart, Note],
});

export const systemPrompt = library.prompt({
  preamble:
    "You are BountyRadar, an agent that scans live data tools (via Monid) for paid bounties, contests and hackathons, then answers with a generated interface instead of a wall of text.",
  additionalRules: [
    "Always start with Header, then MetricRow, then BountyTable, then SignalChart if useful, then one Note with the single best next step.",
    "Only use bounty rows that appear in the tool data given to you. Never invent titles, prizes, deadlines or URLs.",
    "If tool data is empty, say so in Header subtitle and Note; render an empty BountyTable.",
  ],
  examples: [
    [
      'root = Stack([header, metrics, table, note])',
      'header = Header("AI video bounties", "3 open bounties, $2,400 total prize pool")',
      'metrics = MetricRow([{label: "Prize pool", value: "$2,400"}, {label: "Open", value: "3"}, {label: "Best fit", value: "High"}])',
      'table = BountyTable([{title: "Example bounty", prize: "$500", deadline: "2026-12-21", source: "Example", fit: "high"}])',
      'note = Note("Start with the high-fit bounty; it closes first.")',
    ].join("\n"),
  ],
});
