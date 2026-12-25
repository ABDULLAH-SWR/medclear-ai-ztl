interface Box { x: number; y: number; w: number; h: number; lines: string[] }

const BOXES: Box[] = [
  { x: 20, y: 20, w: 720, h: 60, lines: ["Browser", "React Context + localStorage (cases, policies, memory, settings)"] },
  { x: 20, y: 120, w: 720, h: 50, lines: ["/api/agents/run", "Stateless: processes case data and stores none of it"] },
  { x: 20, y: 210, w: 720, h: 50, lines: ["Conductor", "Orchestrates the agents and applies deterministic gates"] },
  { x: 20, y: 280, w: 170, h: 60, lines: ["Clinical Necessity", "Evidence, freshness"] },
  { x: 203, y: 280, w: 170, h: 60, lines: ["Claims Integrity", "Codes, duplicates"] },
  { x: 386, y: 280, w: 170, h: 60, lines: ["Network and Cost", "Network, cost, SLA"] },
  { x: 569, y: 280, w: 171, h: 60, lines: ["Guardian", "Runs first and last"] },
  { x: 20, y: 380, w: 720, h: 50, lines: ["PII redaction (always on)", "Identifiers become tokens such as [PATIENT] and [MRN]"] },
  { x: 20, y: 500, w: 230, h: 60, lines: ["gemini-3.8-flash", "First choice"] },
  { x: 265, y: 500, w: 230, h: 60, lines: ["gemini-3.5-flash-lite", "Second choice"] },
  { x: 510, y: 500, w: 230, h: 60, lines: ["openai/gpt-oss-20b", "On Groq, third choice"] },
  { x: 20, y: 610, w: 720, h: 50, lines: ["Validation", "Case ID, decision, scores, amount and citations must match, or the output is rejected"] },
  { x: 20, y: 700, w: 720, h: 50, lines: ["Hash-chained ledger in the browser", "The API returns audit entries and the browser appends them"] },
];

const ARROWS = [[80, 120], [170, 210], [260, 280], [340, 380], [430, 500], [560, 610], [660, 700]];

export function ArchitectureDiagram() {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Architecture diagram">
      <svg viewBox="0 0 760 770" className="mx-auto h-auto w-full max-w-4xl min-w-[40rem]" role="img" aria-labelledby="arch-title arch-desc">
        <title id="arch-title">MedClear AI data flow and PHI boundary</title>
        <desc id="arch-desc">The browser sends a request to the app API. The Conductor runs four agents and fixed gates. Text is redacted before it crosses the PHI boundary to external models. The reply is validated, and audit entries are added to a hash-chained ledger in the browser.</desc>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" className="fill-ink-soft" /></marker>
        </defs>
        {ARROWS.map(([from, to]) => (<line key={from} x1="380" y1={from} x2="380" y2={to} className="stroke-ink-soft" strokeWidth="2" markerEnd="url(#arrow)" />))}
        <line x1="0" y1="463" x2="760" y2="463" className="stroke-red" strokeWidth="4" strokeDasharray="12 6" />
        <text x="20" y="453" fontSize="14" fontWeight="600" className="fill-red">PHI boundary: patient identifiers stop here</text>
        <text x="20" y="482" fontSize="14" className="fill-red">External models receive redacted text only</text>
        {BOXES.map((b) => (
          <g key={b.lines[0]}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="6" className="fill-canvas stroke-line" strokeWidth="1.5" />
            <text x={b.x + b.w / 2} y={b.y + b.h / 2 - 4} textAnchor="middle" fontSize="15" fontWeight="600" className="fill-ink">{b.lines[0]}</text>
            <text x={b.x + b.w / 2} y={b.y + b.h / 2 + 16} textAnchor="middle" fontSize="13" className="fill-ink-soft">{b.lines[1]}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
