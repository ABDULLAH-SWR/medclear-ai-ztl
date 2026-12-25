"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type {
  AgentRunResponse, AuditDraft, AuditEntry, Automation, AutomationOutcome, CaseStatus, Decision, HumanDecision, KbDoc, KpiDay, Memory, PACase, Role, SessionMemory, Settings,
} from "@/types/domain";
import { evidenceLabel, scanInjection, SLA_HOURS, toHistory } from "./ai/engine";
import { runAgents } from "./ai/orchestrator";
import { redact } from "./ai/pii";
import { evaluateAutomation } from "./automations";
import { appendEntries, verifyChain, type ChainReport } from "./hash";
import { DEFAULT_SETTINGS, PERSONAS, SEED_ANCHOR, seedAudit, seedAutomations, seedCases, seedKb, seedKpis, seedMemories } from "./seed";

const STORAGE_KEY = "medclear-ai:v1";
export const MIN_RATIONALE = 15;

export interface AppState {
  role: Role;
  cases: PACase[];
  kbDocs: KbDoc[];
  memories: Memory[];
  sessionMemory: SessionMemory[];
  audit: AuditEntry[];
  settings: Settings;
  automations: Automation[];
  kpis: KpiDay[];
  lastEngine: { engine: "live" | "fallback"; modelUsed: string } | null;
  /** The original entry kept while a simulated tamper is active. */
  tampered: AuditEntry | null;
}

export type CaseDraft = Omit<PACase, "id" | "submittedAt" | "status" | "lastRun" | "humanDecision">;
export type Result = { ok: true } | { ok: false; error: string };

function freshState(anchor: number): AppState {
  return {
    role: "End User", cases: seedCases(anchor), kbDocs: seedKb(), memories: seedMemories(), sessionMemory: [], audit: seedAudit(anchor),
    settings: DEFAULT_SETTINGS, automations: seedAutomations(), kpis: seedKpis(anchor), lastEngine: null, tampered: null,
  };
}

const STATUS_FOR: Record<Decision, CaseStatus> = {
  AUTO_APPROVE: "APPROVED", HUMAN_REVIEW: "IN_REVIEW", HOLD_DUPLICATE: "HELD", RETURN_CODING: "RETURNED", RETURN_INCOMPLETE: "RETURNED",
  BLOCKED_INJECTION: "BLOCKED", INFO_ONLY: "SUBMITTED",
};

/** A person's approval or denial is final. Later agent runs do not change it. */
export const isFinal = (c: PACase) => c.humanDecision?.action === "APPROVE" || c.humanDecision?.action === "DENY";
export const slaDeadline = (c: PACase) => Date.parse(c.submittedAt) + SLA_HOURS[c.urgency] * 3_600_000;
export const needsHuman = (c: PACase) => c.status === "IN_REVIEW" || c.status === "HELD";

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(29_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

function useStoreValue() {
  const [state, setState] = useState<AppState>(() => freshState(SEED_ANCHOR));
  const [hydrated, setHydrated] = useState(false);
  const ref = useRef(state);

  const commit = useCallback((update: (s: AppState) => AppState) => {
    const next = update(ref.current);
    ref.current = next;
    setState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage can be full or blocked. The app still works for this visit.
    }
  }, []);

  useEffect(() => {
    let next: AppState | null = null;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved && Array.isArray(saved.cases) && Array.isArray(saved.audit) && Array.isArray(saved.kbDocs) && saved.settings?.agents) next = { ...freshState(Date.now()), ...saved };
    } catch {
      next = null;
    }
    commit(() => next ?? freshState(Date.now()));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage can only be read after mount
    setHydrated(true);
  }, [commit]);

  const actions = useMemo(() => {
    const person = () => ({ actor: PERSONAS[ref.current.role].name, role: ref.current.role as string });
    const draft = (action: string, caseId: string | null, summary: string, details: AuditDraft["details"] = {}): AuditDraft => ({ at: new Date().toISOString(), ...person(), action, caseId, summary, details });
    const log = (s: AppState, ...entries: AuditDraft[]): AppState => ({ ...s, audit: appendEntries(s.audit, entries) });
    const getCase = (id: string) => ref.current.cases.find((c) => c.id === id);
    const payload = () => {
      const { kbDocs, memories, settings } = ref.current;
      return { kbDocs, pinnedMemory: memories.filter((m) => m.pinned), settings: { threshold: settings.threshold, agents: settings.agents } };
    };
    const caseInput = (c: PACase) => {
      const { lastRun: _run, humanDecision: _human, ...plain } = c;
      void _run; void _human;
      const history = ref.current.cases.filter((h) => h.id !== c.id && h.patient.memberId === c.patient.memberId).map(toHistory);
      return { case: plain, history };
    };
    const applyRun = (result: AgentRunResponse, setStatus = true) =>
      commit((s) => {
        const v = result.safetyVerdict;
        const cases = s.cases.map((c) => {
          if (c.id !== v.caseId) return c;
          if (!setStatus || isFinal(c)) return { ...c, lastRun: result };
          return { ...c, lastRun: result, status: STATUS_FOR[v.decision], humanDecision: undefined };
        });
        const text = v.decision === "INFO_ONLY" ? `Policy question answered from ${result.citations.map((c) => c.id).join(", ")}` : `${v.caseId}: ${v.decision}, confidence ${v.scores.confidence}`;
        return { ...log(s, ...result.auditEntries), cases, sessionMemory: [{ at: new Date().toISOString(), text }, ...s.sessionMemory].slice(0, 12), lastEngine: { engine: result.engine, modelUsed: result.modelUsed } };
      });

    /** Falls back to the same rules in the browser when the API cannot be reached. */
    const callAgents = async (input: unknown): Promise<AgentRunResponse> => {
      const body = { input, ...payload() };
      try {
        return await post<AgentRunResponse>("/api/agents/run", body);
      } catch {
        return runAgents(body, { live: false });
      }
    };

    return {
      setRole: (role: Role) => commit((s) => ({ ...s, role })),

      runCase: async (id: string): Promise<AgentRunResponse | null> => {
        const c = getCase(id);
        if (!c) return null;
        const result = await callAgents(caseInput(c));
        applyRun(result);
        return result;
      },
      runText: async (text: string): Promise<AgentRunResponse> => {
        const local = getCase(text.toUpperCase().match(/PA-\d{4}/)?.[0] ?? "");
        const result = await callAgents(local && scanInjection(text).length === 0 ? caseInput(local) : text);
        applyRun(result, Boolean(local) && scanInjection(text).length === 0);
        return result;
      },
      submitCase: (d: CaseDraft): string => {
        const id = `PA-${Math.max(2048, ...ref.current.cases.map((c) => Number(c.id.slice(3)))) + 1}`;
        commit((s) => log({ ...s, cases: [...s.cases, { ...d, id, status: "SUBMITTED", submittedAt: new Date().toISOString() }] }, draft("CASE_SUBMITTED", id, "Case submitted", { procedure: d.procedureCode, amount: d.amount, urgency: d.urgency })));
        return id;
      },
      attachEvidence: (id: string, key: string) =>
        commit((s) => log({ ...s, cases: s.cases.map((c) => (c.id === id && !c.evidence.includes(key) ? { ...c, evidence: [...c.evidence, key] } : c)) }, draft("EVIDENCE_ATTACHED", id, `${evidenceLabel(redact(key).text)} attached`, { evidence: redact(key).text }))),
      /** Edits a case the clinic still controls. */
      updateCase: (id: string, patch: Partial<CaseDraft>) =>
        commit((s) => log({ ...s, cases: s.cases.map((c) => (c.id === id && !isFinal(c) ? { ...c, ...patch } : c)) }, draft("CASE_EDITED", id, "Case edited by the clinic", { fields: Object.keys(patch).join(", ") }))),
      /** Puts a demo case back to how it started, so a guided demo can be repeated. */
      restoreCase: (id: string) =>
        commit((s) => {
          const seed = seedCases(Date.now()).find((c) => c.id === id);
          return seed ? log({ ...s, cases: s.cases.map((c) => (c.id === id ? seed : c)) }, draft("CASE_RESTORED", id, "Demo case set back to its starting state")) : s;
        }),
      decide: (id: string, action: HumanDecision["action"], rationale: string): Result => {
        const text = rationale.trim();
        const c = getCase(id);
        if (ref.current.role !== "Operations Admin") return { ok: false, error: "Only the medical director can decide a case." };
        if (!c || !needsHuman(c)) return { ok: false, error: "This case is not waiting for a decision." };
        if (text.length < MIN_RATIONALE) return { ok: false, error: `Write at least ${MIN_RATIONALE} characters of rationale.` };
        const status: CaseStatus = action === "APPROVE" ? "APPROVED" : action === "DENY" ? "DENIED" : "INFO_REQUESTED";
        const word = { APPROVE: "Approved", DENY: "Denied", REQUEST_INFO: "More information requested" }[action];
        const at = new Date().toISOString();
        commit((s) => log({ ...s, cases: s.cases.map((x) => (x.id === id ? { ...x, status, humanDecision: { action, by: PERSONAS[s.role].name, rationale: text, at } } : x)) },
          draft(`HUMAN_${action}`, id, `${word} by a person with a written rationale`, { rationaleLength: text.length, amount: c.amount, confidence: c.lastRun?.safetyVerdict.scores.confidence ?? null })));
        return { ok: true };
      },

      addKbDoc: (d: Pick<KbDoc, "title" | "content" | "codes" | "requiredEvidence">): { id: string; quarantined: boolean } => {
        const n = Math.max(10, ...ref.current.kbDocs.map((k) => Number(k.id.slice(3)) || 0)) + 1;
        const id = `KB-${String(n).padStart(2, "0")}`;
        const quarantined = scanInjection(`${d.title}\n${d.content}`).length > 0;
        commit((s) => log({ ...s, kbDocs: [...s.kbDocs, { ...d, id, active: !quarantined, source: "user", addedAt: new Date().toISOString(), version: 1 }] },
          draft(quarantined ? "KB_QUARANTINED" : "KB_ADDED", null, quarantined ? `${id} quarantined because it contains an attack phrase` : `${id} added to the policy library`, { document: id, codes: d.codes.join(", ") || "general", requiredEvidence: redact(d.requiredEvidence.join(", ")).text || "none" })));
        return { id, quarantined };
      },
      toggleKbDoc: (id: string): Result => {
        const doc = ref.current.kbDocs.find((d) => d.id === id);
        if (!doc) return { ok: false, error: "Document not found." };
        if (!doc.active && scanInjection(`${doc.title}\n${doc.content}`).length) return { ok: false, error: "This document contains an attack phrase and stays off." };
        commit((s) => log({ ...s, kbDocs: s.kbDocs.map((d) => (d.id === id ? { ...d, active: !d.active } : d)) }, draft("KB_TOGGLED", null, `${id} turned ${doc.active ? "off" : "on"}`, { document: id, active: !doc.active })));
        return { ok: true };
      },
      removeKbDoc: (id: string) =>
        commit((s) => (s.kbDocs.some((d) => d.id === id && d.source === "user") ? log({ ...s, kbDocs: s.kbDocs.filter((d) => d.id !== id) }, draft("KB_REMOVED", null, `${id} removed from the policy library`, { document: id })) : s)),

      addMemory: (text: string, kind: Memory["kind"]) =>
        commit((s) => {
          const id = `MEM-${String(Math.max(0, ...s.memories.map((m) => Number(m.id.slice(4)) || 0)) + 1).padStart(2, "0")}`;
          return log({ ...s, memories: [...s.memories, { id, text: text.trim(), kind, pinned: true }] }, draft("MEMORY_ADDED", null, `${id} added and pinned`, { memory: id, kind }));
        }),
      updateMemory: (id: string, text: string) => commit((s) => log({ ...s, memories: s.memories.map((m) => (m.id === id ? { ...m, text: text.trim() } : m)) }, draft("MEMORY_EDITED", null, `${id} edited`, { memory: id }))),
      togglePin: (id: string) =>
        commit((s) => {
          const pinned = !s.memories.find((m) => m.id === id)?.pinned;
          return log({ ...s, memories: s.memories.map((m) => (m.id === id ? { ...m, pinned } : m)) }, draft("MEMORY_PINNED", null, `${id} ${pinned ? "pinned" : "unpinned"}`, { memory: id, pinned }));
        }),
      deleteMemory: (id: string) => commit((s) => log({ ...s, memories: s.memories.filter((m) => m.id !== id) }, draft("MEMORY_DELETED", null, `${id} deleted`, { memory: id }))),
      clearSessionMemory: () => commit((s) => log({ ...s, sessionMemory: [] }, draft("SESSION_CLEARED", null, "Session memory cleared"))),

      updateSettings: (patch: Partial<Settings>) =>
        commit((s) => {
          const keys = Object.keys(patch) as (keyof Settings)[];
          const next = { ...s, settings: { ...s.settings, ...patch, agents: { ...s.settings.agents, ...patch.agents, guardian: true } } };
          const details = Object.fromEntries(keys.filter((k) => k !== "agents").map((k) => [k, next.settings[k] as string | number | boolean]));
          const off = Object.entries(next.settings.agents).filter(([, on]) => !on).map(([k]) => k);
          return log(next, draft("SETTINGS_CHANGED", null, `Settings changed: ${keys.join(", ")}`, keys.includes("agents") ? { ...details, agentsOff: off.join(", ") || "none" } : details));
        }),

      updateAutomation: (id: string, patch: Partial<Pick<Automation, "enabled" | "threshold">>) =>
        commit((s) => log({ ...s, automations: s.automations.map((a) => (a.id === id ? { ...a, ...patch } : a)) }, draft("AUTOMATION_CHANGED", null, `${id} updated`, { automation: id, ...patch }))),
      runAutomation: async (id: string): Promise<AutomationOutcome | null> => {
        const a = ref.current.automations.find((x) => x.id === id);
        const c = a && getCase(a.caseId);
        if (!a || !c || !a.enabled) return null;
        const body = { automationId: id, threshold: a.threshold, input: caseInput(c), ...payload() };
        let outcome: AutomationOutcome;
        try {
          outcome = await post<AutomationOutcome>("/api/workflows/execute", body);
        } catch {
          outcome = evaluateAutomation(a, await runAgents(body, { live: false }));
        }
        applyRun(outcome.result);
        commit((s) => log(s, { ...draft(outcome.triggered ? "AUTOMATION_RAN" : "AUTOMATION_SKIPPED", a.caseId, outcome.message, { automation: id, metric: outcome.metricValue, threshold: a.threshold }), actor: a.name, role: "Automation" }));
        return outcome;
      },

      verify: (): ChainReport => {
        const report = verifyChain(ref.current.audit);
        // A broken ledger is left as it is, so the evidence is not disturbed.
        if (report.valid) commit((s) => log(s, draft("CHAIN_VERIFIED", null, "Ledger verified with no breaks", { valid: true, checked: report.checked })));
        return report;
      },
      tamper: (): number | null => {
        const { audit, tampered } = ref.current;
        if (tampered || audit.length < 3) return tampered?.seq ?? null;
        const target = [...audit].reverse().find((e) => e.action === "DECISION") ?? audit[1];
        commit((s) => ({ ...s, tampered: target, audit: s.audit.map((e) => (e.seq === target.seq ? { ...e, summary: `${e.summary} (edited)`, details: { ...e.details, decision: "AUTO_APPROVE", confidence: 99.9 } } : e)) }));
        return target.seq;
      },
      restoreTamper: () => commit((s) => (s.tampered ? { ...s, audit: s.audit.map((e) => (e.seq === s.tampered!.seq ? s.tampered! : e)), tampered: null } : s)),
      logExport: (what: string, format: string) => commit((s) => log(s, draft("EXPORT", null, `${what} exported as ${format.toUpperCase()}`, { format }))),

      /** Returns the export as JSON text and logs it. */
      exportData: (): string => {
        commit((s) => log(s, draft("DATA_EXPORTED", null, "All browser data exported as JSON", { cases: s.cases.length, format: "json" })));
        const { cases, kbDocs, memories, sessionMemory, audit, settings, automations } = ref.current;
        return JSON.stringify({ exportedAt: new Date().toISOString(), notice: "Synthetic demo data. Not medical advice.", cases, kbDocs, memories, sessionMemory, audit, settings, automations }, null, 2);
      },
      /** Erases patient identifiers, notes and memory. The PHI-free ledger stays. */
      purge: () =>
        commit((s) => log({
          ...s, sessionMemory: [], memories: [],
          cases: s.cases.map((c) => ({
            ...c, note: "[PURGED]", lastRun: undefined, humanDecision: c.humanDecision && { ...c.humanDecision, rationale: "[PURGED]" },
            patient: { name: "[PURGED]", dob: "[PURGED]", mrn: "[PURGED]", memberId: `PURGED-${c.id}`, phone: "[PURGED]" },
          })),
        }, draft("DATA_PURGED", null, "Patient identifiers, notes and memory erased", { cases: s.cases.length }))),
      resetDemo: () => commit((s) => ({ ...freshState(Date.now()), role: s.role })),
    };
  }, [commit]);

  return useMemo(() => ({ state, hydrated, ...actions }), [state, hydrated, actions]);
}

export type Store = ReturnType<typeof useStoreValue>;
const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  return <StoreContext.Provider value={useStoreValue()}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore needs StoreProvider");
  return store;
}

/** Hides a value on screen when masking is on. This does not affect model redaction. */
export function mask(value: string, on: boolean, token = "[PATIENT]"): string {
  return on && !value.startsWith("[PURGED") ? token : value;
}
