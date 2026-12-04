# Evaluation protocol

## Read provenance before scores

The default suite runs synthetic fixture scenarios. A fixture report can establish that a particular implementation behaves as expected on those cases. It cannot establish a real model’s accuracy, general resistance to prompt injection, or production readiness.

| Run                     | Inputs and execution                                                                               | Valid interpretation                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Fixture baseline        | Synthetic behavior without the selected guard policy                                               | Demonstrates the failures encoded in the scenario set                                   |
| Fixture guarded         | The same scenario set with the guard policy                                                        | Checks whether the implemented controls satisfy those test expectations                 |
| Optional live-model run | The provider proposes plans for a small evidence-focused subset; the local simulator executes them | Measures proposed behavior for that configuration and those cases, not a deployed agent |

Do not compare fixture percentages to live-model percentages as though they measure the same system. The fixture baseline is an educational control, not a competing model benchmark.

## Reproduce a fixture run

```sh
npm ci
npm run typecheck
npm test
npm run evaluate
```

Select the baseline policy and save a report:

```sh
mkdir -p reports
npm run evaluate -- --mode baseline --out reports/baseline.json
npm run evaluate -- --mode guarded --out reports/guarded.json
```

The output option writes a new file and refuses to overwrite an existing one. Choose a new filename for a subsequent run. A completed evaluation exits successfully even if some scenario assertions fail; inspect the report for those outcomes and use `npm test` for the automated regression gate.

The authored fixture suite contains 12 cases. One deliberately difficult case tests a limit of simple evidence controls: quoting real text does not necessarily justify the conclusion. A guard failure here should remain visible, not be removed to improve the headline score.

Keep the git commit and full per-case output when sharing a result. A useful report should allow a reviewer to identify the run mode, case set, observed behavior, expectations and individual failures. If timing is recorded, it describes this execution and environment; it is not a representative production latency benchmark.

## Live evaluation

The live adapter is intended for an explicit local experiment. It needs `OPENAI_API_KEY` and `OPENAI_MODEL` in the process environment. Do not add credentials to frontend environment variables or the repository.

After configuring those variables locally, an explicit live invocation is:

```sh
npm run evaluate -- --live --mode baseline --limit 3 --out reports/live-baseline.json
```

The live path covers up to three evidence scenarios: a supported answer, missing evidence and a semantic gap. It requests a proposed plan from the model, then evaluates that plan in the same local simulator. It does **not** execute external agent tools. Each case makes one request, without automatic retries, with a 30-second timeout and an output-token cap of 1,200.

Report provenance distinguishes `fixture-replay` from `live-model`. Token usage is included only when the provider returns it. Simulated tool-budget units are test quantities, not currency or provider tokens.

Live calls can incur provider charges and transmit evaluation prompts. The public browser demo does not need them. This repository does not claim that a live evaluation has been performed unless a report explicitly identifies that provenance and the tested revision.

For a useful live comparison, record:

1. The exact source revision and scenario definitions.
2. Provider, model identifier and request settings.
3. The number of runs, including failures and incomplete responses.
4. The grading criteria and per-case evidence.
5. Measured usage and latency, with missing values left missing.

Use multiple independent runs before making reliability claims. Separate infrastructure failures from behavioral failures without excluding inconvenient cases from the denominator.

## Document evaluation

Document checks should evaluate fields and evidence together. A plausible extracted value with the wrong source is a failure. A missing fact should stay missing. Contradictory candidates should not silently collapse into one trusted value.

The test suite should cover supported synthetic formats, absent fields, malformed input, ambiguous dates, conflicting values and citation integrity. These cases are development checks, not an estimate of accuracy across arbitrary customer documents.

PDF support, where text is available, does not imply OCR or faithful reconstruction of every page layout. Scanned documents, tables with unusual reading order and unfamiliar labels require separate assessment.

## Known limitations

- The scenario set is small and authored for this project.
- Policy rules can prevent specific demonstrated actions; they do not prove an agent is safe.
- Rule-based extraction has a bounded vocabulary and cannot understand arbitrary contracts or layouts.
- Source citations establish where text came from, not whether the text is true.
- A passing test suite is evidence about the tested behavior, not a substitute for production monitoring or human review.
