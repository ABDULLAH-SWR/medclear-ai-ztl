import { Ban, CircleCheck, CircleHelp, CircleX, Clock, Copy, Cpu, Info, Radio, Undo2, UserCheck, type LucideIcon } from "lucide-react";
import type { CaseStatus, Decision, Urgency } from "@/types/domain";

type Tone = "teal" | "amber" | "red" | "plain";
const TONES: Record<Tone, string> = { teal: "text-teal bg-teal-tint", amber: "text-amber bg-amber-tint", red: "text-red bg-red-tint", plain: "text-ink bg-canvas" };

export function Badge({ icon: Icon, tone = "plain", children }: { icon?: LucideIcon; tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-sm font-medium whitespace-nowrap ${TONES[tone]}`}>
      {Icon && <Icon className="size-4 shrink-0" aria-hidden />}{children}
    </span>
  );
}

export const DECISIONS: Record<Decision, { label: string; tone: Tone; icon: LucideIcon }> = {
  AUTO_APPROVE: { label: "Approved by AI", tone: "teal", icon: CircleCheck },
  HUMAN_REVIEW: { label: "Human review", tone: "amber", icon: UserCheck },
  HOLD_DUPLICATE: { label: "Held as duplicate", tone: "amber", icon: Copy },
  RETURN_CODING: { label: "Returned: codes", tone: "amber", icon: Undo2 },
  RETURN_INCOMPLETE: { label: "Returned: evidence", tone: "amber", icon: Undo2 },
  BLOCKED_INJECTION: { label: "Blocked", tone: "red", icon: Ban },
  INFO_ONLY: { label: "Policy answer", tone: "plain", icon: Info },
};
const STATUSES: Record<CaseStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  SUBMITTED: { label: "Submitted", tone: "plain", icon: Clock },
  APPROVED: { label: "Approved", tone: "teal", icon: CircleCheck },
  IN_REVIEW: { label: "In review", tone: "amber", icon: UserCheck },
  HELD: { label: "On hold", tone: "amber", icon: Copy },
  RETURNED: { label: "Returned", tone: "amber", icon: Undo2 },
  BLOCKED: { label: "Blocked", tone: "red", icon: Ban },
  DENIED: { label: "Denied by human", tone: "red", icon: CircleX },
  INFO_REQUESTED: { label: "Info requested", tone: "amber", icon: CircleHelp },
};

export function DecisionBadge({ decision }: { decision: Decision }) {
  const d = DECISIONS[decision];
  return <Badge icon={d.icon} tone={d.tone}>{d.label}</Badge>;
}
export function StatusBadge({ status }: { status: CaseStatus }) {
  const s = STATUSES[status];
  return <Badge icon={s.icon} tone={s.tone}>{s.label}</Badge>;
}
export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return <Badge icon={Clock} tone={urgency === "EMERGENT" ? "red" : urgency === "EXPEDITED" ? "amber" : "plain"}>{urgency[0] + urgency.slice(1).toLowerCase()}</Badge>;
}
export function EngineBadge({ engine, model, compact }: { engine: "live" | "fallback" | null; model?: string; compact?: boolean }) {
  if (compact) return <Badge icon={engine === "live" ? Radio : Cpu} tone={engine === "live" ? "teal" : "plain"}>{engine === "live" ? "Live" : engine ? "Fallback" : "Checking"}</Badge>;
  if (!engine) return <Badge icon={Cpu}>Checking engine</Badge>;
  return engine === "live" ? <Badge icon={Radio} tone="teal">Live Model{model ? ` (${model})` : " ready"}</Badge> : <Badge icon={Cpu}>Fallback Mode</Badge>;
}
