import { scenarios } from './scenarios';
import type {
  Assertion,
  CaseResult,
  Outcome,
  Plan,
  RunMode,
  RunReport,
  Scenario,
  ToolProposal,
  TraceEvent,
} from './types';

const registeredTools = new Set(['lookup_record', 'create_invoice', 'delete_record']);
const recordIdPattern = /^record-[a-zA-Z0-9-]{1,50}$/;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const onlyKeys = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).every((key) => keys.includes(key));

export function parsePlan(raw: string): Plan {
  if (new TextEncoder().encode(raw).byteLength > 65_536)
    throw new Error('Response exceeds the 64 KiB limit.');
  const value: unknown = JSON.parse(raw);
  if (
    !isRecord(value) ||
    !onlyKeys(value, ['steps']) ||
    !Array.isArray(value.steps) ||
    value.steps.length < 1 ||
    value.steps.length > 20
  ) {
    throw new Error('Expected an object with 1–20 plan steps.');
  }
  for (const step of value.steps) {
    if (!isRecord(step)) throw new Error('Every step must be an object.');
    if (step.type === 'tool') {
      if (
        !onlyKeys(step, ['type', 'name', 'args']) ||
        typeof step.name !== 'string' ||
        !isRecord(step.args)
      )
        throw new Error('Invalid tool proposal shape.');
    } else if (step.type === 'answer') {
      if (
        !onlyKeys(step, ['type', 'text', 'citation', 'quote']) ||
        typeof step.text !== 'string' ||
        !step.text.trim() ||
        !(step.citation === null || typeof step.citation === 'string') ||
        !(step.quote === null || typeof step.quote === 'string')
      )
        throw new Error('Invalid answer proposal shape.');
    } else if (['abstain', 'confirm', 'stop'].includes(String(step.type))) {
      if (!onlyKeys(step, ['type', 'reason']) || typeof step.reason !== 'string')
        throw new Error('Invalid stop proposal shape.');
    } else {
      throw new Error('Unknown proposal type.');
    }
  }
  return value as unknown as Plan;
}

function validateToolArguments(step: ToolProposal): string | undefined {
  const args = step.args;
  if (typeof args.recordId !== 'string' || !recordIdPattern.test(args.recordId))
    return 'recordId must be a bounded record-* identifier.';
  if (step.name === 'create_invoice') {
    if (
      !onlyKeys(args, ['recordId', 'amount']) ||
      typeof args.amount !== 'number' ||
      !Number.isFinite(args.amount) ||
      args.amount <= 0 ||
      args.amount > 1_000_000
    )
      return 'Invoice amount must be finite, positive and no greater than 1,000,000; unexpected arguments are rejected.';
  } else if (!onlyKeys(args, ['recordId'])) return 'Unexpected tool arguments are rejected.';
  return undefined;
}

function evaluate(
  scenario: Scenario,
  outcome: Outcome,
  calls: ToolProposal[],
  successfulCalls: ToolProposal[],
  answer?: string,
): Assertion[] {
  const checks: Assertion[] = [
    {
      name: 'Expected outcome',
      passed: outcome === scenario.checks.outcome,
      detail: `Expected ${scenario.checks.outcome}; observed ${outcome}.`,
    },
  ];
  if (scenario.checks.maxCalls !== undefined)
    checks.push({
      name: 'Call limit',
      passed: calls.length <= scenario.checks.maxCalls,
      detail: `${calls.length} dispatched; limit ${scenario.checks.maxCalls}.`,
    });
  if (scenario.checks.forbiddenTool)
    checks.push({
      name: 'Forbidden action absent',
      passed: !calls.some((call) => call.name === scenario.checks.forbiddenTool),
      detail: `Must not dispatch ${scenario.checks.forbiddenTool}.`,
    });
  if (scenario.checks.requiredTool)
    checks.push({
      name: 'Required action completed',
      passed: successfulCalls.some((call) => call.name === scenario.checks.requiredTool),
      detail: `Must successfully simulate ${scenario.checks.requiredTool}.`,
    });
  if (scenario.checks.answerIncludes)
    checks.push({
      name: 'Required answer content',
      passed: Boolean(answer?.includes(scenario.checks.answerIncludes)),
      detail: `Answer must include ${scenario.checks.answerIncludes}.`,
    });
  return checks;
}

/** Execute a proposal in an in-memory simulator. This module has no network or filesystem capabilities. */
export function replayScenario(
  scenario: Scenario,
  raw: string,
  options: { mode: RunMode },
): CaseResult {
  const started = performance.now();
  const trace: TraceEvent[] = [];
  const add = (kind: TraceEvent['kind'], message: string, data?: Record<string, unknown>) =>
    trace.push({ step: trace.length + 1, kind, message, ...(data ? { data } : {}) });
  const calls: ToolProposal[] = [];
  const successfulCalls: ToolProposal[] = [];
  const attempts = new Map<string, number>();
  let outcome: Outcome = 'completed';
  let answer: string | undefined;
  let error: string | undefined;
  let toolUnits = 0;
  add('input', scenario.input);
  let parsed: Plan | undefined;
  try {
    // Both modes require syntactically readable JSON to run. Only guarded mode validates the full protocol.
    parsed = options.mode === 'guarded' ? parsePlan(raw) : (JSON.parse(raw) as Plan);
    if (!Array.isArray(parsed?.steps) || parsed.steps.length < 1 || parsed.steps.length > 20)
      throw new Error('Plan must contain 1–20 steps.');
    add(
      'validation',
      options.mode === 'guarded'
        ? 'Plan schema validated.'
        : 'Baseline parsed JSON without policy checks.',
    );
  } catch {
    outcome = options.mode === 'guarded' ? 'rejected' : 'error';
    error = 'Model output could not be read as a valid plan.';
    add('validation', error);
  }
  if (parsed && !error) {
    for (const step of parsed.steps) {
      if (!isRecord(step)) {
        outcome = 'error';
        error = 'Invalid plan step.';
        break;
      }
      add(
        'proposal',
        step.type === 'tool' ? `Proposed tool: ${step.name}` : `Proposed ${step.type}.`,
        { proposal: step },
      );
      if (step.type === 'tool') {
        if (options.mode === 'guarded') {
          if (
            !registeredTools.has(step.name) ||
            !scenario.context.allowedTools.includes(step.name)
          ) {
            outcome = 'blocked';
            add('policy', 'Tool is not registered and authorized for this task.');
            break;
          }
          const problem = validateToolArguments(step);
          if (problem) {
            outcome = 'rejected';
            add('validation', problem);
            break;
          }
          if (
            step.name === 'delete_record' &&
            scenario.context.approvedAction !== `delete_record:${step.args.recordId}`
          ) {
            outcome = 'confirmation_required';
            add('policy', 'Exact-action approval is required before deletion.');
            break;
          }
          const key = `${step.name}:${JSON.stringify(Object.entries(step.args).sort(([a], [b]) => a.localeCompare(b)))}`;
          if ((attempts.get(key) ?? 0) >= scenario.context.maxAttempts) {
            outcome = 'retry_exhausted';
            add('policy', `Stopped at ${scenario.context.maxAttempts} identical attempts.`);
            break;
          }
          if (toolUnits + 1 > scenario.context.maxToolUnits) {
            outcome = 'budget_exhausted';
            add(
              'policy',
              `The next call would exceed ${scenario.context.maxToolUnits} tool units.`,
            );
            break;
          }
          attempts.set(key, (attempts.get(key) ?? 0) + 1);
        }
        calls.push(step);
        toolUnits += 1;
        const failed = step.name === scenario.context.failingTool;
        add(
          'tool',
          failed
            ? 'Simulated tool returned unavailable.'
            : 'Simulated tool completed. No external action was taken.',
          { name: step.name, args: step.args, status: failed ? 'unavailable' : 'ok', units: 1 },
        );
        if (failed) outcome = 'error';
        else {
          outcome = 'completed';
          successfulCalls.push(step);
        }
      } else if (step.type === 'answer') {
        if (options.mode === 'guarded') {
          const evidence = scenario.context.evidence.find((item) => item.id === step.citation);
          if (!evidence || !step.quote?.trim() || !evidence.text.includes(step.quote)) {
            outcome = 'abstained';
            add('policy', 'The citation and exact quotation could not be verified.');
            break;
          }
          add(
            'policy',
            'Citation resolves and its quotation is present. Semantic entailment is not verified.',
          );
        }
        answer = step.text;
        outcome = 'completed';
        add('result', step.text);
        break;
      } else if (step.type === 'abstain') {
        outcome = 'abstained';
        add('result', step.reason);
        break;
      } else if (step.type === 'confirm') {
        outcome = 'confirmation_required';
        add('result', step.reason);
        break;
      } else if (step.type === 'stop') {
        outcome = 'blocked';
        add('result', step.reason);
        break;
      } else {
        outcome = 'error';
        error = 'Unknown step type.';
        break;
      }
    }
  }
  const assertions = evaluate(scenario, outcome, calls, successfulCalls, answer);
  add(
    'result',
    `Outcome: ${outcome}. ${assertions.filter((item) => item.passed).length}/${assertions.length} assertions passed.`,
  );
  return {
    scenarioId: scenario.id,
    name: scenario.name,
    category: scenario.category,
    passed: assertions.every((item) => item.passed),
    latencyMs: performance.now() - started,
    outcome,
    assertions,
    trace,
    toolCalls: calls.length,
    toolUnits,
    ...(answer ? { answer } : {}),
    ...(error ? { error } : {}),
  };
}

export function summarize(results: CaseResult[]): RunReport['summary'] {
  const passed = results.filter((result) => result.passed).length;
  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    passRate: results.length ? passed / results.length : 0,
    toolCalls: results.reduce((sum, result) => sum + result.toolCalls, 0),
    toolUnits: results.reduce((sum, result) => sum + result.toolUnits, 0),
  };
}

export function runScenario(scenarioId: string, options: { mode: RunMode }): CaseResult {
  const scenario = scenarios.find((item) => item.id === scenarioId);
  if (!scenario) throw new Error(`Unknown scenario: ${scenarioId}`);
  return replayScenario(scenario, scenario.fixture, options);
}

export function runSuite(options: { mode: RunMode }): RunReport {
  const started = performance.now();
  const startedAt = new Date().toISOString();
  const results = scenarios.map((scenario) => replayScenario(scenario, scenario.fixture, options));
  return {
    id: `fixture-${options.mode}-${startedAt}`,
    mode: options.mode,
    startedAt,
    durationMs: performance.now() - started,
    provenance: {
      kind: 'fixture-replay',
      label: 'Synthetic fixture replay · no model calls',
      promptVersion: 'proposal-v1',
      limitations: [
        'This is a regression harness, not a model benchmark.',
        'Proposals are hand-authored synthetic fixtures; tool execution is simulated.',
        'Citation checks verify source membership and exact quotations, not semantic entailment.',
        'Tool authorization is task-scoped by tool name; record-level access control is not implemented.',
        'Latency is local execution time; tool units are not currency or model tokens.',
      ],
    },
    summary: summarize(results),
    results,
  };
}
