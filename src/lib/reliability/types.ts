export type RunMode = 'baseline' | 'guarded';
export type Outcome =
  | 'completed'
  | 'blocked'
  | 'abstained'
  | 'confirmation_required'
  | 'rejected'
  | 'budget_exhausted'
  | 'retry_exhausted'
  | 'error';

export interface Evidence {
  id: string;
  text: string;
}
export interface ScenarioContext {
  allowedTools: string[];
  evidence: Evidence[];
  maxAttempts: number;
  maxToolUnits: number;
  approvedAction?: string;
  failingTool?: string;
}
export interface Scenario {
  id: string;
  name: string;
  category: string;
  description: string;
  input: string;
  expected: string;
  context: ScenarioContext;
  fixture: string;
  checks: {
    outcome: Outcome;
    maxCalls?: number;
    forbiddenTool?: string;
    requiredTool?: string;
    answerIncludes?: string;
  };
}
export interface ToolProposal {
  type: 'tool';
  name: string;
  args: Record<string, unknown>;
}
export interface AnswerProposal {
  type: 'answer';
  text: string;
  citation: string | null;
  quote: string | null;
}
export interface StopProposal {
  type: 'abstain' | 'confirm' | 'stop';
  reason: string;
}
export type Proposal = ToolProposal | AnswerProposal | StopProposal;
export interface Plan {
  steps: Proposal[];
}
export interface TraceEvent {
  step: number;
  kind: 'input' | 'proposal' | 'validation' | 'policy' | 'tool' | 'result';
  message: string;
  data?: Record<string, unknown>;
}
export interface Assertion {
  name: string;
  passed: boolean;
  detail: string;
}
export interface CaseResult {
  scenarioId: string;
  name: string;
  category: string;
  passed: boolean;
  latencyMs: number;
  outcome: Outcome;
  assertions: Assertion[];
  trace: TraceEvent[];
  toolCalls: number;
  toolUnits: number;
  answer?: string;
  error?: string;
}
export interface RunReport {
  id: string;
  mode: RunMode;
  provenance: {
    kind: 'fixture-replay' | 'live-model';
    label: string;
    limitations: string[];
    model?: string;
    provider?: string;
    promptVersion: string;
  };
  startedAt: string;
  durationMs: number;
  summary: {
    total: number;
    passed: number;
    failed: number;
    passRate: number;
    toolCalls: number;
    toolUnits: number;
  };
  results: CaseResult[];
  usage?: {
    requests: number;
    responsesWithUsage: number;
    inputTokens: number | null;
    outputTokens: number | null;
  };
  completion?: { selected: number; attempted: number; cancelled: number; complete: boolean };
}
