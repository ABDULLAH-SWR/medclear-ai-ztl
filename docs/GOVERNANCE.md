# Governance

## Human control
AI can approve, return, or escalate. Only a human can deny. Only the Operations Admin role records a human decision, with a reason of at least 15 characters. Roles are a demo switcher, not real access control.

## PHI handling
Case data is sent to the app's own API for processing and is not stored there. Identifiers are redacted before every external model call, and this cannot be turned off. The screen masking toggle changes only what is displayed. Redaction is pattern-based and can miss unusual formats.

## Model use
Fixed rules choose the decision. A model only writes the explanation, and output that does not match the rules or cites an unknown policy is rejected. If no model succeeds, the app answers from the rules. Injection attempts are blocked before any model call.

## Memory
Session and saved memories are held in the browser. Memory can add caution or next steps. It never loosens a gate.

## Audit
Each entry is chained to the previous one with SHA-256. Verification shows where the chain breaks. It does not prevent tampering: someone who controls the browser could rebuild the whole chain.

## Retention
Data stays in browser storage until you purge it or reset the demo. Data residency, retention period and zero model training are each a Simulated Policy Control (Production Blueprint).

## Known limits
Synthetic data only. No login. No server database. English pattern-based shields can miss new attacks. No certification is claimed. Not medical advice.
