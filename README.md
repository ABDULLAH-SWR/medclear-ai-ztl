# MedClear AI

Prior authorization with human control. Clinics submit treatment requests, agents check them against coverage policies, and people decide the risky cases.

**AI can approve, return, or escalate. Only a human can deny.**

All data is synthetic. Not medical advice.

Live demo: https://medclear-ai-ztl.vercel.app

## Run it

```bash
npm install
npm run dev
```

Optional environment variables (for example in `.env.local`, which is not committed):

- `GEMINI_API_KEY`
- `GROQ_API_KEY`

Without keys the app runs in Fallback Mode and answers from the rules.

```bash
npm run golden   # decision tests, no model needed
npm run build
```

## Structure

- `src/app` pages and API routes
- `src/lib/ai` rules engine, orchestrator, model calls, redaction
- `src/lib` store, seed data, hash chain
- `src/components` shared, workspace, governance and showcase components
- `docs/GOVERNANCE.md` governance notes

## Model cascade

Rules run first and choose the decision. The model only writes the explanation.

1. `gemini-3.8-flash`
2. `gemini-3.5-flash-lite`
3. `openai/gpt-oss-20b` on Groq
4. Rules-only fallback

Output that changes the case ID, decision, scores, amount or citations is rejected. Blocked injections never reach a model.

## Limits

- Data is stored in the browser. There is no database and no login.
- The role switcher is a demo aid, not access control.
- Redaction and injection shields use English patterns and can miss new attacks.
- Residency, retention and zero-training settings are simulated policy controls.
- The ledger shows tampering, but someone who controls the browser could rebuild the chain.
- Outcome figures (3.2 days to under 1 minute, 61% to 92% completeness) are a simulated baseline.
