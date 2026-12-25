import type { AgentRunResponse, Automation, AutomationOutcome } from "@/types/domain";

/** An automation only decides whether its own action fires. It never changes a gate or a decision. */
export function evaluateAutomation(a: Automation, result: AgentRunResponse): AutomationOutcome {
  const v = result.safetyVerdict;
  const metricValue = { slaHours: v.slaHours, D: v.scores.D, amount: v.amount, missing: v.missingEvidence.length, injection: v.injectionMatches.length }[a.metric];
  const triggered = a.comparator === ">=" ? metricValue >= a.threshold : metricValue <= a.threshold;
  const value = a.unit === "USD" ? `$${metricValue.toLocaleString("en-US")}` : `${metricValue} ${a.unit}`;
  const limit = a.unit === "USD" ? `$${a.threshold.toLocaleString("en-US")}` : `${a.threshold} ${a.unit}`;
  return {
    automationId: a.id, triggered, metricValue, result,
    message: triggered ? `${a.name} ran on ${v.caseId}: ${value} meets the limit of ${limit}.` : `${a.name} did not act on ${v.caseId}: ${value} does not meet the limit of ${limit}.`,
  };
}
