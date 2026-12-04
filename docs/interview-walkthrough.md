# Five-minute technical walkthrough

This walkthrough is a way to demonstrate the repository honestly. Use the actual output on screen; do not memorize a score or present fixture results as a commercial model benchmark.

## 1. State the engineering problem

“An AI workflow needs more than a plausible answer. I want to inspect what happened, which constraints were applied, and which evidence supports the result.”

Open the portfolio and the repository side by side. Explain that the site is the presentation layer and that the core modules can be tested independently.

## 2. Run the reliability lab

Run a fixture baseline and inspect a failed case. Show its input, expected behavior and trace. Then run the guarded mode and explain the specific control that changes the outcome.

Distinguish the fixture adapter from a real provider. Explain why a deterministic suite is useful for regression checks and why it cannot answer how often a real model will fail. Point to the separate live evaluation entry point and its credentials boundary.

## 3. Trace a document fact

Load a synthetic document. Choose an extracted field and follow its citation back to the original text. Remove a relevant line or introduce a conflicting value, analyze it again and inspect the resulting warning or missing/conflict state.

Ask a question that the document supports, then one it cannot answer. Explain how abstention prevents the interface from turning a guess into an apparently verified fact.

## 4. Show the checks and tradeoffs

Open a test that exercises a failure path, then its implementation. Explain why the check is meaningful: it validates an externally observable requirement, such as source integrity or a bounded retry, rather than merely copying the implementation’s conditions.

Discuss a deliberate boundary: the public demo has no shared document storage, OCR service or uncontrolled paid model endpoint. Describe what a real production use case would require before adding those features.

## 5. Close with the next experiment

Choose one concrete next step: independently authored evaluation cases, a versioned live-model comparison, or a labeled document corpus that measures field-level precision and recall. Explain what evidence would change your current design.

## Questions to prepare for

- How do you keep expected outcomes independent of the code being evaluated?
- Which failure cases are missing from the suite?
- What can a citation prove, and what can it not prove?
- How would you prevent provider credentials and uploaded documents from reaching the client bundle or logs?
- What would change for multiple tenants, large files or concurrent evaluation jobs?
- How would you measure regressions without hiding abstentions, provider failures or incomplete runs?
