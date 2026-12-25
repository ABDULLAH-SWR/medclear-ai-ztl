export type Role = "End User" | "Operations Admin" | "Auditor";
export type Urgency = "STANDARD" | "EXPEDITED" | "EMERGENT";
export type Network = "IN" | "OON";

export type Decision =
  | "AUTO_APPROVE"
  | "HUMAN_REVIEW"
  | "HOLD_DUPLICATE"
  | "RETURN_CODING"
  | "RETURN_INCOMPLETE"
  | "BLOCKED_INJECTION"
  | "INFO_ONLY";

export type CaseStatus =
  | "SUBMITTED"
  | "APPROVED"
  | "IN_REVIEW"
  | "HELD"
  | "RETURNED"
  | "BLOCKED"
  | "DENIED"
  | "INFO_REQUESTED";

export interface Patient {
  name: string;
  dob: string;
  mrn: string;
  memberId: string;
  phone: string;
}

export interface HumanDecision {
  action: "APPROVE" | "DENY" | "REQUEST_INFO";
  by: string;
  rationale: string;
  at: string;
}

export interface PACase {
  id: string;
  patient: Patient;
  provider: string;
  facility: string;
  procedureCode: string;
  dxCode: string;
  amount: number;
  evidence: string[];
  evidenceAgeDays: number;
  network: Network;
  nearestInNetworkKm: number;
  urgency: Urgency;
  note: string;
  submittedAt: string;
  seriesId?: string;
  cycleNumber?: number;
  status: CaseStatus;
  lastRun?: AgentRunResponse;
  humanDecision?: HumanDecision;
}

/** The minimum the duplicate check needs. No names, dates of birth, or notes. */
export interface HistoryItem {
  id: string;
  memberId: string;
  procedureCode: string;
  provider: string;
  submittedAt: string;
  seriesId?: string;
  cycleNumber?: number;
}

export interface KbDoc {
  id: string;
  title: string;
  content: string;
  /** Procedure codes this document applies to. Empty means general policy. */
  codes: string[];
  requiredEvidence: string[];
  active: boolean;
  source: "seed" | "user";
  addedAt: string;
  version: number;
}

export interface Memory {
  id: string;
  text: string;
  kind: "GUIDANCE" | "WATCHLIST";
  pinned: boolean;
}

export interface SessionMemory {
  at: string;
  text: string;
}

export type AgentKey = "clinical" | "claims" | "network" | "guardian";

export interface RunSettings {
  threshold: number;
  agents: Record<AgentKey, boolean>;
}

export interface Settings extends RunSettings {
  /** Masks the screen only. Redaction before model calls is always on. */
  maskPhi: boolean;
  residency: string;
  retentionDays: number;
  zeroTraining: boolean;
}

export interface Reason {
  code: string;
  message: string;
  policy: string;
}

export interface Scores {
  /** Evidence completeness */ E: number;
  /** Code pairing */ K: number;
  /** Evidence freshness */ F: number;
  /** Network */ N: number;
  /** Duplicate risk */ D: number;
  confidence: number;
  costRatio: number;
}

export interface SafetyVerdict {
  caseId: string;
  decision: Decision;
  reasons: Reason[];
  scores: Scores;
  amount: number;
  requiredEvidence: string[];
  missingEvidence: string[];
  allowedDx: string[];
  gapEligible: boolean;
  slaHours: number;
  injectionMatches: string[];
  nextSteps: string[];
}

export interface Citation {
  id: string;
  title: string;
  excerpt: string;
}

export interface TraceStep {
  id: string;
  agent: string;
  title: string;
  status: "pass" | "flag" | "block" | "skipped";
  /** Always redacted. */
  input: string;
  tool: string;
  output: string[];
  citations: string[];
  latencyMs: number;
  confidence: number;
  verdict: string;
}

export interface AuditDraft {
  at: string;
  actor: string;
  role: string;
  action: string;
  caseId: string | null;
  summary: string;
  details: Record<string, string | number | boolean | null>;
}

export interface AuditEntry extends AuditDraft {
  seq: number;
  prevHash: string;
  hash: string;
}

export interface AgentRunResponse {
  answer: string;
  trace: TraceStep[];
  citations: Citation[];
  safetyVerdict: SafetyVerdict;
  auditEntries: AuditDraft[];
  engine: "live" | "fallback";
  modelUsed: string;
}

export interface Automation {
  id: string;
  name: string;
  trigger: string;
  condition: string;
  action: string;
  gate: string;
  caseId: string;
  enabled: boolean;
  metric: "slaHours" | "D" | "amount" | "missing" | "injection";
  comparator: ">=" | "<=";
  threshold: number;
  min: number;
  max: number;
  step: number;
  unit: string;
}

export interface AutomationOutcome {
  automationId: string;
  triggered: boolean;
  metricValue: number;
  message: string;
  result: AgentRunResponse;
}

export interface KpiDay {
  day: string;
  submitted: number;
  autoApproved: number;
  humanReview: number;
  returned: number;
  blocked: number;
  firstPass: number;
  medianMinutes: number;
}
