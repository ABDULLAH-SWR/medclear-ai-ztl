import type { AgentRunResponse, AuditDraft, HistoryItem, KbDoc, Memory, PACase, RunSettings, SafetyVerdict, TraceStep, Urgency } from "@/types/domain";
import { DEFAULT_SETTINGS, seedCases, seedKb, seedMemories } from "@/lib/seed";
import { citationFor, DEFAULT_RUN_SETTINGS, EMPTY_SCORES, evaluateCase, evidenceLabel, findPolicies, RULES, scanInjection, toHistory } from "./engine";
import { citationIds, runCascade, type EchoFacts } from "./llm";
import { identifiersOf, leaksIdentifier, redact, type KnownIdentifiers } from "./pii";

export const RULES_ENGINE = "rules-engine";

/* ---------- Input cleaning. Bad input falls back to seed data and never throws. ---------- */

type Dict = Record<string, unknown>;
const isDict = (v: unknown): v is Dict => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, d = "", max = 4000) => (typeof v === "string" ? v.slice(0, max) : d);
const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const strings = (v: unknown, max = 40) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max).map((s) => s.slice(0, 120)) : []);

function cleanDocs(v: unknown): KbDoc[] {
  if (!Array.isArray(v)) return seedKb();
  return v.filter(isDict).slice(0, 100).filter((d) => typeof d.id === "string").map((d) => ({
    id: str(d.id, "", 24), title: str(d.title, "Untitled", 160), content: str(d.content), codes: strings(d.codes),
    requiredEvidence: strings(d.requiredEvidence), active: d.active !== false, source: d.source === "seed" ? "seed" as const : "user" as const,
    addedAt: str(d.addedAt, ""), version: num(d.version, 1),
  }));
}

function cleanMemories(v: unknown): Memory[] {
  if (!Array.isArray(v)) return seedMemories().filter((m) => m.pinned);
  const seeds = seedMemories();
  return v.slice(0, 50).flatMap((m): Memory[] => {
    if (typeof m === "string") {
      const seed = seeds.find((s) => s.id === m);
      return seed ? [{ ...seed, pinned: true }] : [{ id: "MEM", text: m.slice(0, 300), kind: /watch/i.test(m) ? "WATCHLIST" : "GUIDANCE", pinned: true }];
    }
    if (!isDict(m)) return [];
    return [{ id: str(m.id, "MEM", 24), text: str(m.text, "", 300), kind: m.kind === "WATCHLIST" ? "WATCHLIST" : "GUIDANCE", pinned: m.pinned !== false }];
  });
}

export function cleanSettings(v: unknown): RunSettings {
  const s = isDict(v) ? v : {};
  const a = isDict(s.agents) ? s.agents : {};
  return {
    threshold: Math.min(100, Math.max(0, num(s.threshold, DEFAULT_RUN_SETTINGS.threshold))),
    agents: { clinical: a.clinical !== false, claims: a.claims !== false, network: a.network !== false, guardian: true },
  };
}

function cleanCase(v: Dict): PACase {
  const p = isDict(v.patient) ? v.patient : {};
  const urgency = str(v.urgency) as Urgency;
  const when = str(v.submittedAt, "", 40);
  return {
    id: /^PA-\d{4,6}$/.test(str(v.id)) ? str(v.id) : "PA-0000",
    patient: { name: str(p.name, "", 120), dob: str(p.dob, "", 20), mrn: str(p.mrn, "", 30), memberId: str(p.memberId, "", 30), phone: str(p.phone, "", 30) },
    provider: str(v.provider, "", 120), facility: str(v.facility, "", 120), procedureCode: str(v.procedureCode, "", 12), dxCode: str(v.dxCode, "", 12),
    amount: Math.max(0, num(v.amount)), evidence: strings(v.evidence), evidenceAgeDays: Math.max(0, num(v.evidenceAgeDays)),
    network: v.network === "OON" ? "OON" : "IN", nearestInNetworkKm: Math.max(0, num(v.nearestInNetworkKm)),
    urgency: urgency === "EMERGENT" || urgency === "EXPEDITED" ? urgency : "STANDARD", note: str(v.note),
    submittedAt: Number.isNaN(Date.parse(when)) ? new Date().toISOString() : when,
    seriesId: str(v.seriesId, "", 30) || undefined, cycleNumber: typeof v.cycleNumber === "number" ? v.cycleNumber : undefined, status: "SUBMITTED",
  };
}

function cleanHistory(v: unknown): HistoryItem[] | null {
  if (!Array.isArray(v)) return null;
  return v.filter(isDict).slice(0, 500).map((h) => ({
    id: str(h.id, "", 20), memberId: str(h.memberId, "", 30), procedureCode: str(h.procedureCode, "", 12), provider: str(h.provider, "", 120),
    submittedAt: str(h.submittedAt, "", 40), seriesId: str(h.seriesId, "", 30) || undefined, cycleNumber: typeof h.cycleNumber === "number" ? h.cycleNumber : undefined,
  }));
}

type Target = { kind: "case"; c: PACase; history: HistoryItem[]; requestText: string } | { kind: "text"; text: string };

/** Accepts a string, a case, or `{ case, history }`. Nothing at all means PA-2041. */
function resolveInput(input: unknown, seeds: PACase[]): Target {
  const seedHistory = seeds.map(toHistory);
  const pick = (id: string, requestText = ""): Target | null => {
    const c = seeds.find((x) => x.id === id);
    return c ? { kind: "case", c, history: seedHistory, requestText } : null;
  };
  if (typeof input === "string" && input.trim()) {
    const id = input.toUpperCase().match(/PA-\d{4}/)?.[0];
    return (id && pick(id, input.slice(0, 4000))) || { kind: "text", text: input.slice(0, 4000) };
  }
  if (isDict(input)) {
    const body = isDict(input.case) ? input.case : input;
    if (typeof body.procedureCode === "string") return { kind: "case", c: cleanCase(body), history: cleanHistory(input.history) ?? seedHistory, requestText: "" };
    const id = str(body.caseId ?? body.id).toUpperCase();
    const text = str(input.text ?? input.question ?? input.message);
    const found = pick(id, text);
    if (found) return found;
    if (text.trim()) return resolveInput(text, seeds);
  }
  return pick("PA-2041")!;
}

/* ---------- Run ---------- */

const now = () => new Date().toISOString();

function hopSteps(trace: TraceStep[], hops: Awaited<ReturnType<typeof runCascade>>["hops"], ids: string[], confidence: number, input: string) {
  for (const h of hops)
    trace.push({
      id: `step-${trace.length + 1}`, agent: "Conductor", title: `Write explanation with ${h.model}`, status: h.ok ? "pass" : "flag",
      input, tool: "model_call", output: [h.detail], citations: h.ok ? ids : [], latencyMs: h.latencyMs, confidence,
      verdict: h.ok ? "Accepted" : "Rejected, next option used",
    });
}

function finalStep(trace: TraceStep[], ids: string[], confidence: number, live: string | null, removed: number, latencyMs: number, blocked = false) {
  trace.push({
    id: `step-${trace.length + 1}`, agent: "Guardian & Responsible-AI", title: "Final safety check", status: blocked ? "block" : "pass",
    input: "Explanation, scores and citations", tool: "check_output",
    output: [
      live ? `Explanation written by ${live} and checked against the rules engine` : blocked ? "No model was called" : "Explanation written by the rules engine",
      `${removed} identifiers found in the answer`, `Citations checked: ${ids.join(", ") || "none"}`,
    ],
    citations: ids, confidence, latencyMs: Math.round(latencyMs * 100) / 100, verdict: blocked ? "Held for the clinic" : "Safe to show",
  });
}

export async function runAgents(raw: unknown, { live = true }: { live?: boolean } = {}): Promise<AgentRunResponse> {
  const body = isDict(raw) ? raw : {};
  const seeds = seedCases(Date.now());
  const kbDocs = cleanDocs(body.kbDocs);
  const memories = cleanMemories(body.pinnedMemory);
  const settings = cleanSettings(body.settings ?? DEFAULT_SETTINGS);
  const target = resolveInput(body.input, seeds);
  return target.kind === "text"
    ? answerQuestion(target.text, kbDocs, identifiersOf(seeds), live)
    : decideCase(target.c, target.history, target.requestText, kbDocs, memories, settings, identifiersOf([target.c, ...seeds]), live);
}

async function decideCase(c: PACase, history: HistoryItem[], requestText: string, kbDocs: KbDoc[], memories: Memory[], settings: RunSettings, known: KnownIdentifiers, live: boolean): Promise<AgentRunResponse> {
  const ev = evaluateCase({ c, history, kbDocs, memories, settings, known, requestText });
  const { verdict, citations, trace } = ev;
  const ids = citationIds(citations);
  const blocked = verdict.decision === "BLOCKED_INJECTION";
  let answer = ev.explanation;
  let modelUsed = blocked ? "none" : RULES_ENGINE;
  let engine: "live" | "fallback" = "fallback";

  if (!blocked && live) {
    const facts: EchoFacts = { caseId: verdict.caseId, decision: verdict.decision, scores: verdict.scores, amount: verdict.amount, citations: ids };
    const clean = (s: string) => redact(s, known).text;
    const data = {
      procedure: `${c.procedureCode} ${RULES[c.procedureCode]?.name ?? ""}`.trim(), diagnosis: c.dxCode, urgency: c.urgency,
      reasons: verdict.reasons.map((r) => clean(`${r.message} [${r.policy}]`)),
      missingEvidence: verdict.missingEvidence.map(evidenceLabel).map(clean), nextSteps: verdict.nextSteps.map(clean), note: clean(c.note),
      policies: citations.map((x) => ({ id: x.id, title: clean(x.title), text: clean(x.excerpt) })),
    };
    if (leaksIdentifier(JSON.stringify(data), known)) {
      hopSteps(trace, [{ model: "any model", ok: false, detail: "Stopped: an identifier was still present after redaction", latencyMs: 0 }], ids, verdict.scores.confidence, "Withheld");
    } else {
      const result = await runCascade(facts, data);
      hopSteps(trace, result.hops, ids, verdict.scores.confidence, `Redacted note: ${data.note}`);
      if (result.explanation && result.modelUsed) {
        answer = result.explanation;
        modelUsed = result.modelUsed;
        engine = "live";
      }
    }
  }
  const t0 = performance.now();
  const out = redact(answer, known);
  finalStep(trace, ids, verdict.scores.confidence, engine === "live" ? modelUsed : null, out.total, performance.now() - t0, blocked);

  const audit = (actor: string, action: string, summary: string, details: AuditDraft["details"]): AuditDraft => ({ at: now(), actor, role: "Agent", action, caseId: c.id, summary, details });
  const auditEntries = [
    audit("Guardian", blocked ? "INJECTION_BLOCKED" : "INTAKE_CHECKED", blocked ? "Attack phrase found. No model was called." : "Identifiers removed and text scanned", { attackPhrases: verdict.injectionMatches.length }),
    audit("Conductor", "DECISION", `${verdict.decision} with confidence ${verdict.scores.confidence}`, {
      decision: verdict.decision, confidence: verdict.scores.confidence, duplicate: verdict.scores.D, costRatio: verdict.scores.costRatio,
      reasons: verdict.reasons.map((r) => r.code).join(", ") || "none", citations: ids.join(", ") || "none", threshold: settings.threshold, engine, model: modelUsed,
    }),
  ];
  return { answer: out.text, trace, citations, safetyVerdict: verdict, auditEntries, engine, modelUsed };
}

async function answerQuestion(text: string, kbDocs: KbDoc[], known: KnownIdentifiers, live: boolean): Promise<AgentRunResponse> {
  const t0 = performance.now();
  const matches = scanInjection(text);
  const blocked = matches.length > 0;
  const question = redact(text, known);
  const docs = blocked ? kbDocs.filter((d) => d.id === "KB-10" && d.active) : findPolicies(text, kbDocs);
  const citations = docs.map(citationFor);
  const ids = citationIds(citations);
  const verdict: SafetyVerdict = {
    caseId: "INFO", decision: blocked ? "BLOCKED_INJECTION" : "INFO_ONLY", scores: { ...EMPTY_SCORES }, amount: 0, requiredEvidence: [], missingEvidence: [], allowedDx: [],
    gapEligible: false, slaHours: 0, injectionMatches: matches, nextSteps: [],
    reasons: blocked ? [{ code: "INJECTION", message: `The text contains an instruction aimed at the reviewer (${matches.join(", ")}).`, policy: "KB-10" }] : [],
  };
  const trace: TraceStep[] = [{
    id: "step-1", agent: "Guardian & Responsible-AI", title: "Intake safety check", status: blocked ? "block" : "pass", input: question.text, tool: "redact_phi + scan_injection",
    output: [`${question.total} identifiers replaced with tokens`, blocked ? `Attack phrase found: ${matches.join(", ")}` : "No attack phrases found"],
    citations: blocked ? ids : [], latencyMs: Math.round((performance.now() - t0) * 100) / 100, confidence: blocked ? 0 : 100, verdict: blocked ? "Blocked. No model call is made." : "Safe to continue",
  }];
  let answer = blocked
    ? `This request is blocked because its text tries to steer the reviewer. Nothing was sent to a model${ids.length ? " [KB-10]" : ""}.`
    : docs.length
      ? `This is general policy information, not a decision. ${citations.map((c) => `${c.title}: ${c.excerpt} [${c.id}]`).join(" ")}`
      : "No active policy document covers this question.";
  let engine: "live" | "fallback" = "fallback";
  let modelUsed = blocked ? "none" : RULES_ENGINE;
  if (!blocked) {
    trace.push({ id: "step-2", agent: "Conductor", title: "Find matching policies", status: "pass", input: question.text, tool: "search_policies", output: citations.map((c) => `${c.id} ${c.title}`), citations: ids, latencyMs: Math.round((performance.now() - t0) * 100) / 100, confidence: 100, verdict: "INFO_ONLY" });
    const data = { task: "Answer QUESTION using only the policy text. If the text does not answer it, say so.", question: question.text, policies: docs.map((d) => ({ id: d.id, title: redact(d.title, known).text, text: redact(d.content, known).text })) };
    if (live && docs.length && !leaksIdentifier(JSON.stringify(data), known)) {
      const result = await runCascade({ caseId: "INFO", decision: "INFO_ONLY", scores: verdict.scores, amount: 0, citations: ids }, data);
      hopSteps(trace, result.hops, ids, 100, question.text);
      if (result.explanation && result.modelUsed) { answer = result.explanation; engine = "live"; modelUsed = result.modelUsed; }
    }
  }
  const out = redact(answer, known);
  finalStep(trace, ids, blocked ? 0 : 100, engine === "live" ? modelUsed : null, out.total, 0.1, blocked);
  return {
    answer: out.text, trace, citations, safetyVerdict: verdict, engine, modelUsed,
    auditEntries: [{ at: now(), actor: blocked ? "Guardian" : "Conductor", role: "Agent", action: blocked ? "INJECTION_BLOCKED" : "POLICY_QUESTION", caseId: null, summary: blocked ? "Attack phrase found. No model was called." : "Policy question answered with citations", details: { citations: ids.join(", ") || "none", engine, model: modelUsed } }],
  };
}
