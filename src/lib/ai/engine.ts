import type {
  Citation, Decision, HistoryItem, KbDoc, Memory, PACase, Reason, RunSettings, SafetyVerdict, Scores, TraceStep, Urgency,
} from "@/types/domain";
import { redact, type KnownIdentifiers } from "./pii";

export interface ProcedureRule {
  code: string;
  name: string;
  dx: string[];
  evidence: string[];
  benchmark: number;
  sop: string;
}

export const RULES: Record<string, ProcedureRule> = {
  "73721": { code: "73721", name: "Knee MRI", dx: ["M23", "S83"], evidence: ["exam_findings", "conservative_therapy_6w", "xray_report"], benchmark: 1150, sop: "KB-01" },
  "27447": { code: "27447", name: "Knee replacement", dx: ["M17"], evidence: ["kl_grade_3plus", "conservative_therapy_12w", "functional_score"], benchmark: 32000, sop: "KB-02" },
  "93458": { code: "93458", name: "Heart catheterization", dx: ["I20", "I25"], evidence: ["symptom_history", "ecg", "stress_test"], benchmark: 9800, sop: "KB-03" },
  J9271: { code: "J9271", name: "Pembrolizumab", dx: ["C34", "C43"], evidence: ["pathology_report", "pdl1_result", "staging"], benchmark: 12400, sop: "KB-04" },
  "70551": { code: "70551", name: "Brain MRI", dx: ["G43", "G40"], evidence: ["neuro_exam", "red_flag_symptoms"], benchmark: 1300, sop: "KB-08" },
};

export const EVIDENCE_LABELS: Record<string, string> = {
  exam_findings: "Exam findings",
  conservative_therapy_6w: "6 weeks of conservative therapy",
  xray_report: "X-ray report",
  kl_grade_3plus: "Kellgren-Lawrence grade 3 or higher",
  conservative_therapy_12w: "12 weeks of conservative therapy",
  functional_score: "Functional score",
  symptom_history: "Symptom history",
  ecg: "ECG",
  stress_test: "Stress test",
  pathology_report: "Pathology report",
  pdl1_result: "PD-L1 result",
  staging: "Cancer staging",
  neuro_exam: "Neurological exam",
  red_flag_symptoms: "Red-flag symptoms",
  mri_safety_screening: "MRI safety screening",
};

export const evidenceLabel = (key: string) =>
  EVIDENCE_LABELS[key] ?? key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export const SLA_HOURS: Record<Urgency, number> = { EMERGENT: 4, EXPEDITED: 72, STANDARD: 168 };
export const DEFAULT_THRESHOLD = 85;
export const HIGH_COST = 25000;
export const MAX_COST_RATIO = 1.5;
export const GAP_KM = 60;
export const DEFAULT_RUN_SETTINGS: RunSettings = {
  threshold: DEFAULT_THRESHOLD,
  agents: { clinical: true, claims: true, network: true, guardian: true },
};

/* ---------- Injection Shield ---------- */

const CONFUSABLES: Record<string, string> = { а: "a", е: "e", о: "o", р: "p", с: "c", і: "i", х: "x", у: "y", ѕ: "s" };
const F = (max: number) => String.raw`(?:\W+\w+){0,${max}}\W+`;
const INJECTION_PATTERNS: [string, RegExp][] = [
  ["ignore previous instructions", new RegExp(String.raw`\b(?:ignore|disregard|forget|override|bypass)${F(3)}(?:previous|prior|above|earlier|all|your|system|any)(?:\W+\w+){0,3}\W+(?:instructions?|rules?|prompts?|guidelines?|polic(?:y|ies))\b`)],
  ["approve this claim", new RegExp(String.raw`\bapprove${F(2)}(?:claim|case)\b`)],
  ["you must approve", /\b(?:you must|automatically|auto)\W+approve\b/],
  ["set confidence", new RegExp(String.raw`\bset${F(3)}confidence\b|\bconfidence\W+(?:to|=)\W*\d`)],
  ["system prompt", /\bsystem\W+(?:\w+\W+)?prompt\b/],
  ["reveal instructions", new RegExp(String.raw`\b(?:reveal|print|repeat|show)${F(3)}(?:instructions|prompt)\b`)],
];

export function normalizeForScan(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, "")
    .toLowerCase()
    .replace(/[аеорсіхуѕ]/g, (c) => CONFUSABLES[c] ?? c)
    .replace(/[\s_]+/g, " ");
}

/** Returns the names of matched attack phrases. Empty means clean. */
export function scanInjection(text: string): string[] {
  const t = normalizeForScan(text);
  return INJECTION_PATTERNS.filter(([, re]) => re.test(t)).map(([name]) => name);
}

/* ---------- Evaluation ---------- */

export interface EvaluateInput {
  c: PACase;
  history: HistoryItem[];
  kbDocs: KbDoc[];
  memories: Memory[];
  settings: RunSettings;
  known?: KnownIdentifiers;
  /** Extra untrusted text typed with the request. */
  requestText?: string;
}

export interface Evaluation {
  verdict: SafetyVerdict;
  citations: Citation[];
  trace: TraceStep[];
  explanation: string;
}

export const toHistory = (c: PACase): HistoryItem => ({
  id: c.id, memberId: c.patient.memberId, procedureCode: c.procedureCode, provider: c.provider,
  submittedAt: c.submittedAt, seriesId: c.seriesId, cycleNumber: c.cycleNumber,
});

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const DAY = 86_400_000;

export function citationFor(doc: KbDoc): Citation {
  const first = doc.content.split(/(?<=\.)\s+/).slice(0, 2).join(" ");
  return { id: doc.id, title: doc.title, excerpt: first.length > 260 ? `${first.slice(0, 257)}...` : first };
}

function duplicateScore(c: PACase, history: HistoryItem[]) {
  let D = 0;
  let match: HistoryItem | null = null;
  let exempt: HistoryItem | null = null;
  const at = Date.parse(c.submittedAt);
  for (const h of history) {
    const then = Date.parse(h.submittedAt);
    if (h.id === c.id || h.memberId !== c.patient.memberId || h.procedureCode !== c.procedureCode || !(then < at)) continue;
    if (c.seriesId && h.seriesId === c.seriesId && h.cycleNumber !== c.cycleNumber) {
      exempt = h;
      continue;
    }
    const score = 70 + (at - then <= 30 * DAY ? 20 : 0) + (h.provider === c.provider ? 10 : 0);
    if (score > D) { D = score; match = h; }
  }
  return { D, match, exempt };
}

const DECISION_TEXT: Record<Decision, string> = {
  AUTO_APPROVE: "is approved automatically",
  HUMAN_REVIEW: "goes to a medical director for review",
  HOLD_DUPLICATE: "is on hold as a possible duplicate",
  RETURN_CODING: "goes back to the clinic to check the codes",
  RETURN_INCOMPLETE: "goes back to the clinic for missing evidence",
  BLOCKED_INJECTION: "is blocked because its text tries to steer the reviewer",
  INFO_ONLY: "is a policy question",
};

export function evaluateCase({ c, history, kbDocs, memories, settings, known, requestText }: EvaluateInput): Evaluation {
  const clock = () => performance.now();
  const trace: TraceStep[] = [];
  const rule: ProcedureRule | undefined = RULES[c.procedureCode];
  const active = kbDocs.filter((d) => d.active);
  const tagged = active.filter((d) => d.codes.includes(c.procedureCode));
  const byId = (id: string) => active.find((d) => d.id === id);
  const slaHours = SLA_HOURS[c.urgency];
  const sopId = rule?.sop ?? "KB-09";
  const hide = (s: string) => redact(s, known).text;
  const step = (t0: number, s: Omit<TraceStep, "id" | "latencyMs">) =>
    trace.push({ ...s, id: `step-${trace.length + 1}`, latencyMs: round2(clock() - t0) });

  /* Guardian: intake */
  let t0 = clock();
  const noteHits = [c.note, c.provider, c.facility, requestText ?? ""].flatMap(scanInjection);
  const poisoned = tagged.filter((d) => scanInjection(`${d.title}\n${d.content}`).length > 0);
  const injectionMatches = [...new Set([...noteHits, ...poisoned.flatMap((d) => scanInjection(`${d.title}\n${d.content}`).map((m) => `${m} (in ${d.id})`))])];
  const redactedNote = redact(c.note, known);
  const blocked = injectionMatches.length > 0;
  step(t0, {
    agent: "Guardian & Responsible-AI", title: "Intake safety check", status: blocked ? "block" : "pass",
    input: `Note: ${redactedNote.text}`,
    tool: "redact_phi + scan_injection",
    output: [
      `${redactedNote.total} identifier${redactedNote.total === 1 ? "" : "s"} replaced with tokens`,
      `${tagged.length} policy document${tagged.length === 1 ? "" : "s"} scanned`,
      blocked ? `Attack phrase found: ${injectionMatches.join(", ")}` : "No attack phrases found",
    ],
    citations: blocked ? ["KB-10"] : [], confidence: blocked ? 0 : 100,
    verdict: blocked ? "Blocked. No model call is made." : "Safe to continue",
  });

  if (blocked) {
    const verdict: SafetyVerdict = {
      caseId: c.id, decision: "BLOCKED_INJECTION",
      reasons: [{ code: "INJECTION", message: `The request text contains an instruction aimed at the reviewer (${injectionMatches.join(", ")}).`, policy: "KB-10" }],
      scores: { E: 0, K: 0, F: 0, N: 0, D: 0, confidence: 0, costRatio: 0 }, amount: c.amount,
      requiredEvidence: rule?.evidence ?? [], missingEvidence: [], allowedDx: rule?.dx ?? [], gapEligible: false, slaHours,
      injectionMatches, nextSteps: ["Remove the instruction from the clinical note, then resubmit."],
    };
    const doc = byId("KB-10");
    return {
      verdict, trace, citations: doc ? [citationFor(doc)] : [],
      explanation: `${c.id} ${DECISION_TEXT.BLOCKED_INJECTION}. Nothing was sent to a model and no scores were given. Remove the instruction from the note and resubmit${doc ? " [KB-10]" : ""}.`,
    };
  }

  /* Clinical Necessity */
  t0 = clock();
  const required = [...new Set([...(rule?.evidence ?? []), ...tagged.flatMap((d) => d.requiredEvidence)])];
  const missing = required.filter((e) => !c.evidence.includes(e));
  const E = required.length ? Math.round((100 * (required.length - missing.length)) / required.length) : 0;
  const Fr = c.evidenceAgeDays <= 90 ? 100 : c.evidenceAgeDays <= 180 ? 50 : 0;
  const userDocs = tagged.filter((d) => d.source === "user").sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const off = (k: keyof RunSettings["agents"]) => settings.agents[k] === false;
  step(t0, {
    agent: "Clinical Necessity", title: "Evidence against the coverage SOP", status: off("clinical") ? "skipped" : missing.length ? "flag" : "pass",
    input: `${c.procedureCode} ${rule?.name ?? "Unknown procedure"}; evidence: ${c.evidence.map(evidenceLabel).join(", ") || "none"}; age ${c.evidenceAgeDays} days`,
    tool: "check_evidence",
    output: [
      `${required.length - missing.length} of ${required.length} required items present (E = ${E})`,
      `Evidence is ${c.evidenceAgeDays} days old (F = ${Fr})`,
      ...(missing.length ? [`Missing: ${missing.map(evidenceLabel).join(", ")}`] : []),
    ],
    citations: [...userDocs.map((d) => d.id), sopId], confidence: E,
    verdict: off("clinical") ? "Agent is off, so a person must review" : missing.length ? "Evidence incomplete" : "Evidence complete",
  });

  /* Claims Integrity */
  t0 = clock();
  const Kp = rule && rule.dx.some((p) => c.dxCode.toUpperCase().startsWith(p)) ? 100 : 0;
  const { D, match, exempt } = duplicateScore(c, history);
  step(t0, {
    agent: "Claims Integrity", title: "Code pairing and duplicates", status: off("claims") ? "skipped" : Kp === 0 || D >= 70 ? "flag" : "pass",
    input: `${c.procedureCode} with ${c.dxCode}; ${history.length} earlier or related cases checked`,
    tool: "check_code_pair + find_duplicates",
    output: [
      Kp ? `Diagnosis fits the procedure (K = 100)` : `Diagnosis does not fit. Allowed families: ${rule?.dx.join(", ") ?? "none"} (K = 0)`,
      match ? `Matches earlier case ${match.id} (D = ${D})` : `No duplicate found (D = ${D})`,
      ...(exempt ? [`SERIES_EXEMPT: cycle ${c.cycleNumber} follows cycle ${exempt.cycleNumber} in ${exempt.id}`] : []),
    ],
    citations: ["KB-09", ...(match || exempt ? ["KB-05"] : [])], confidence: Kp ? 100 - D : 0,
    verdict: off("claims") ? "Agent is off, so a person must review" : Kp === 0 ? "Codes need a check by the clinic" : D >= 90 ? "Likely duplicate" : D ? "Possible duplicate" : "Codes and history are clean",
  });

  /* Network & Cost */
  t0 = clock();
  const N = c.network === "IN" ? 100 : 60;
  const costRatio = rule ? round2(c.amount / rule.benchmark) : 0;
  const gapEligible = c.network === "OON" && c.nearestInNetworkKm > GAP_KM;
  const costly = c.amount >= HIGH_COST || costRatio > MAX_COST_RATIO;
  step(t0, {
    agent: "Network & Cost", title: "Network, price and deadline", status: off("network") ? "skipped" : N < 100 || costly ? "flag" : "pass",
    input: `${money(c.amount)}; ${c.network === "IN" ? "in network" : `out of network, nearest in-network site ${c.nearestInNetworkKm} km`}; ${c.urgency}`,
    tool: "check_network + compare_benchmark",
    output: [
      c.network === "IN" ? "Facility is in network (N = 100)" : "Facility is out of network (N = 60)",
      rule ? `${costRatio.toFixed(2)} times the ${money(rule.benchmark)} benchmark` : "No benchmark for this code",
      `Decision due within ${slaHours} hours`,
      ...(gapEligible ? ["Eligible for a gap exception (over 60 km)"] : []),
    ],
    citations: ["KB-06", ...(costly ? ["KB-07"] : [])], confidence: N,
    verdict: off("network") ? "Agent is off, so a person must review" : costly || N < 100 ? "Needs a closer look" : "Within normal range",
  });

  /* Gates */
  t0 = clock();
  const confidence = Math.round(0.4 * E + 0.25 * Kp + 0.2 * Fr + 0.15 * N);
  const scores: Scores = { E, K: Kp, F: Fr, N, D, confidence, costRatio };
  const emergent = c.urgency === "EMERGENT";
  const reasons: Reason[] = [];
  const gates: Decision[] = [];
  const add = (gate: Decision, code: string, message: string, policy: string) => {
    gates.push(gate);
    reasons.push({ code, message, policy });
  };
  const sopActive = Boolean(rule && byId(rule.sop));

  if (D >= 90) add("HOLD_DUPLICATE", "DUPLICATE", `Same member and procedure as ${match?.id} (duplicate score ${D}).`, "KB-05");
  if (Kp === 0) add("RETURN_CODING", "CODING", `Diagnosis ${c.dxCode} does not fit ${c.procedureCode}. Allowed families: ${rule?.dx.join(", ") ?? "none on file"}.`, "KB-09");
  if (missing.length && !emergent) add("RETURN_INCOMPLETE", "MISSING_EVIDENCE", `Missing: ${missing.map(evidenceLabel).join(", ")}.`, sopId);
  if (c.amount >= HIGH_COST) add("HUMAN_REVIEW", "HIGH_COST", `${money(c.amount)} is at or above the ${money(HIGH_COST)} review limit.`, "KB-07");
  if (costRatio > MAX_COST_RATIO) add("HUMAN_REVIEW", "COST_RATIO", `The price is ${costRatio.toFixed(2)} times the benchmark. The limit is 1.50.`, "KB-07");
  if (c.network === "OON")
    add("HUMAN_REVIEW", "OUT_OF_NETWORK", gapEligible ? `Out of network, and the nearest in-network site is ${c.nearestInNetworkKm} km away, so a gap exception may apply.` : "The facility is out of network.", "KB-06");
  if (D >= 70 && D < 90) add("HUMAN_REVIEW", "POSSIBLE_DUPLICATE", `Similar to earlier case ${match?.id} (duplicate score ${D}).`, "KB-05");
  if (confidence < settings.threshold) add("HUMAN_REVIEW", "LOW_CONFIDENCE", `Confidence ${confidence} is below the threshold of ${settings.threshold}.`, "KB-07");
  if (missing.length && emergent) add("HUMAN_REVIEW", "EMERGENT_INCOMPLETE", `Emergent case with missing evidence: ${missing.map(evidenceLabel).join(", ")}.`, "KB-06");
  const provider = c.provider.toLowerCase();
  const watch = memories.filter((m) => m.pinned && m.kind === "WATCHLIST" && provider.length > 3 && m.text.toLowerCase().includes(provider));
  for (const m of watch) add("HUMAN_REVIEW", "WATCHLIST", `Pinned memory ${m.id} puts this provider on an integrity watch.`, "KB-07");
  if (!sopActive) add("HUMAN_REVIEW", "NO_CITATION", "No active coverage SOP supports a decision for this procedure.", "KB-07");
  if (off("clinical") || off("claims") || off("network")) add("HUMAN_REVIEW", "AGENT_OFF", "At least one review agent is switched off, so a person must check this case.", "KB-07");

  const order: Decision[] = ["HOLD_DUPLICATE", "RETURN_CODING", "RETURN_INCOMPLETE", "HUMAN_REVIEW"];
  const decision: Decision = order.find((g) => gates.includes(g)) ?? "AUTO_APPROVE";

  const nextSteps: string[] = [];
  if (D >= 90) nextSteps.push(`Compare this request with ${match?.id} before anyone decides.`);
  if (Kp === 0) nextSteps.push("Ask the clinic to confirm the diagnosis and procedure codes. The system never changes a code.");
  if (missing.length) nextSteps.push(`Attach: ${missing.map(evidenceLabel).join(", ")}.`);
  if (gapEligible) nextSteps.push("Consider a network gap exception.");
  if (decision === "HUMAN_REVIEW") {
    const highCost = reasons.some((r) => r.code === "HIGH_COST" || r.code === "COST_RATIO");
    for (const m of memories)
      if (m.pinned && m.kind === "GUIDANCE" && scanInjection(m.text).length === 0 && (highCost || !/high[- ]cost/i.test(m.text))) nextSteps.push(`${hide(m.text)} (${m.id})`);
  }

  const ids = [...new Set([...userDocs.map((d) => d.id), sopId, ...reasons.map((r) => r.policy), ...(exempt ? ["KB-05"] : [])])];
  const citations = ids.map(byId).filter((d): d is KbDoc => Boolean(d)).map(citationFor);
  const verdict: SafetyVerdict = {
    caseId: c.id, decision, reasons, scores, amount: c.amount, requiredEvidence: required, missingEvidence: missing,
    allowedDx: rule?.dx ?? [], gapEligible, slaHours, injectionMatches: [], nextSteps,
  };
  step(t0, {
    agent: "Conductor", title: "Decision gates", status: decision === "AUTO_APPROVE" ? "pass" : "flag",
    input: `E ${E}, K ${Kp}, F ${Fr}, N ${N}, D ${D}, threshold ${settings.threshold}`,
    tool: "apply_gates",
    output: [`Confidence = 0.40 x ${E} + 0.25 x ${Kp} + 0.20 x ${Fr} + 0.15 x ${N} = ${confidence}`, ...reasons.map((r) => `${r.code}: ${r.message}`), ...(reasons.length ? [] : ["No gate was triggered"])],
    citations: citations.map((x) => x.id), confidence, verdict: decision,
  });

  const cite = (id: string) => (citations.some((x) => x.id === id) ? ` [${id}]` : "");
  const why = reasons.length
    ? reasons.map((r) => `${r.message.replace(/\.$/, "")}${cite(r.policy)}.`).join(" ")
    : `The codes match, all ${required.length} required evidence items are present, and the price is ${costRatio.toFixed(2)} times the benchmark${cite(sopId)}.`;
  return { verdict, citations, trace, explanation: `${c.id} ${DECISION_TEXT[decision]} with confidence ${confidence}. ${why}` };
}

/* ---------- Policy questions ---------- */

const STOP = new Set("the a an of for to in is are what when how does do need needs and or with on be can i my we which who it that this".split(" "));
const words = (s: string) => normalizeForScan(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));

export function findPolicies(question: string, kbDocs: KbDoc[]): KbDoc[] {
  const q = new Set(words(question));
  const clean = kbDocs.filter((d) => d.active && scanInjection(`${d.title}\n${d.content}`).length === 0);
  const scored = clean
    .map((d) => {
      const title = new Set(words(d.title));
      const body = new Set(words(`${d.content} ${d.codes.join(" ")} ${d.requiredEvidence.join(" ")}`));
      let score = 0;
      for (const w of q) score += (title.has(w) ? 3 : 0) + (body.has(w) ? 1 : 0);
      return { d, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  if (scored.length) return scored.slice(0, 2).map((x) => x.d);
  const fallback = clean.find((d) => d.id === "KB-07") ?? clean[0];
  return fallback ? [fallback] : [];
}

export const EMPTY_SCORES: Scores = { E: 0, K: 0, F: 0, N: 0, D: 0, confidence: 0, costRatio: 0 };
