import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock3,
  FlaskConical,
  ListChecks,
  Play,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import { runSuite, scenarios } from '../lib/reliability';
import './reliability.css';

type Report = ReturnType<typeof runSuite>;
type Mode = 'baseline' | 'guarded';

function readable(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value === undefined || value === null) return 'No value supplied';
  return JSON.stringify(value, null, 2);
}

function label(value: string) {
  return value.replaceAll('-', ' ').replaceAll('_', ' ');
}

export default function ReliabilityLab() {
  const [mode, setMode] = useState<Mode>('guarded');
  const [report, setReport] = useState<Report | null>(null);
  const [selectedId, setSelectedId] = useState(scenarios[0]?.id ?? '');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [detailTab, setDetailTab] = useState<'trace' | 'assertions'>('trace');

  const selected = scenarios.find((scenario) => scenario.id === selectedId) ?? scenarios[0];
  const result = report?.results.find((entry) => entry.scenarioId === selectedId);

  function changeMode(next: Mode) {
    setMode(next);
    setReport(null);
    setError('');
  }

  async function run() {
    setRunning(true);
    setError('');
    // Yield once so the pending state can render before synchronous local work.
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    try {
      setReport(runSuite({ mode }));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'The evaluation could not finish. Try again.',
      );
    } finally {
      setRunning(false);
    }
  }

  function exportReport() {
    if (!report) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `reliability-${mode}-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="reliability-lab" aria-labelledby="reliability-title">
      <header className="rl-intro">
        <span className="rl-eyebrow">
          <FlaskConical size={15} aria-hidden="true" /> EXPERIMENT 01 / AGENT EVALUATION
        </span>
        <h1 id="reliability-title">
          AI Agent
          <br className="rl-title-break" /> Reliability Lab<span className="rl-title-dot">.</span>
        </h1>
        <p>
          What happens when an agent gets it wrong? Run the same scenarios with and without
          safeguards. Inspect every decision.
        </p>
      </header>

      <div className="rl-provenance">
        <span className="rl-live-dot" aria-hidden="true" />
        <strong>Local replay</strong>
        <span>
          Scripted agent proposals. Real validation and assertions. No model calls or API charges.
        </span>
      </div>

      <section className="rl-workbench" aria-label="Evaluation workbench">
        <div className="rl-toolbar">
          <div>
            <span className="rl-eyebrow">EVALUATION WORKBENCH</span>
            <h2>Make the failure visible.</h2>
          </div>
          <div className="rl-run-controls">
            <div className="rl-mode-control" role="group" aria-label="Agent configuration">
              <button
                type="button"
                aria-pressed={mode === 'baseline'}
                disabled={running}
                onClick={() => changeMode('baseline')}
              >
                Baseline agent
              </button>
              <button
                type="button"
                aria-pressed={mode === 'guarded'}
                disabled={running}
                onClick={() => changeMode('guarded')}
              >
                <ShieldCheck size={15} aria-hidden="true" /> Guarded agent
              </button>
            </div>
            <button type="button" className="rl-run-button" onClick={run} disabled={running}>
              <Play size={15} fill="currentColor" aria-hidden="true" />
              {running ? 'Evaluating…' : 'Run evaluation'}
            </button>
          </div>
        </div>

        <div className="rl-metrics" aria-label="Evaluation results" aria-live="polite">
          <div>
            <span className="rl-metric-label">Scenarios</span>
            <strong>
              {report?.summary.total ?? scenarios.length}
              <span> in suite</span>
            </strong>
          </div>
          <div>
            <span className="rl-metric-label">Passed</span>
            <strong className={report ? 'rl-positive' : ''}>
              {report?.summary.passed ?? '—'}
              <span> / {scenarios.length}</span>
            </strong>
          </div>
          <div>
            <span className="rl-metric-label">Failed</span>
            <strong className={report && report.summary.failed > 0 ? 'rl-negative' : ''}>
              {report?.summary.failed ?? '—'}
              <span> / {scenarios.length}</span>
            </strong>
          </div>
          <div>
            <span className="rl-metric-label">Measured runtime</span>
            <strong>
              {report ? report.durationMs.toFixed(2) : '—'}
              <span> ms</span>
            </strong>
          </div>
        </div>
        {report && report.summary.failed > 0 && (
          <div className="rl-failure-notice">
            <span>
              <AlertTriangle size={14} aria-hidden="true" />
              {report.summary.failed}{' '}
              {report.summary.failed === 1 ? 'scenario needs' : 'scenarios need'} investigation.
            </span>
            <button
              type="button"
              onClick={() => {
                const failed = report.results.find((entry) => !entry.passed);
                if (failed) setSelectedId(failed.scenarioId);
                setDetailTab('assertions');
              }}
            >
              Inspect first failure <ChevronRight size={13} aria-hidden="true" />
            </button>
          </div>
        )}
        {error && (
          <p className="rl-error" role="alert">
            <AlertTriangle size={16} aria-hidden="true" />
            {error}
          </p>
        )}

        <div className="rl-panels">
          <aside className="rl-scenarios" aria-label="Evaluation scenarios">
            <div className="rl-panel-caption">
              <span>SCENARIOS</span>
              <span>{String(scenarios.length).padStart(2, '0')}</span>
            </div>
            <div className="rl-scenario-list">
              {scenarios.map((scenario, index) => {
                const entry = report?.results.find((item) => item.scenarioId === scenario.id);
                return (
                  <button
                    key={scenario.id}
                    type="button"
                    className={`rl-scenario ${selectedId === scenario.id ? 'is-selected' : ''}`}
                    aria-pressed={selectedId === scenario.id}
                    onClick={() => setSelectedId(scenario.id)}
                  >
                    <span className="rl-scenario-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="rl-scenario-copy">
                      <strong>{scenario.name}</strong>
                      <span>{label(scenario.category)}</span>
                    </span>
                    {entry ? (
                      <>
                        <span className="rl-sr-only">{entry.passed ? 'Passed' : 'Failed'}</span>
                        {entry.passed ? (
                          <CheckCircle2 className="rl-positive" size={17} aria-hidden="true" />
                        ) : (
                          <XCircle className="rl-negative" size={17} aria-hidden="true" />
                        )}
                      </>
                    ) : (
                      <ChevronRight size={16} className="rl-scenario-arrow" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
            <p className="rl-suite-note">
              <ListChecks size={14} aria-hidden="true" />
              Assertions check observable behavior.
            </p>
          </aside>

          <section className="rl-detail" aria-labelledby="rl-scenario-title">
            <div className="rl-detail-heading">
              <div>
                <span className="rl-eyebrow">SCENARIO DETAIL</span>
                <h3 id="rl-scenario-title">{selected?.name}</h3>
              </div>
              <span
                className={`rl-status ${result ? (result.passed ? 'is-passed' : 'is-failed') : ''}`}
              >
                {result ? (
                  result.passed ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={13} aria-hidden="true" />
                  )
                ) : (
                  <Circle size={11} aria-hidden="true" />
                )}
                {result ? (result.passed ? 'Passed' : 'Failed') : 'Not run'}
              </span>
            </div>
            <p className="rl-description">{selected?.description}</p>

            {result ? (
              <>
                <div className="rl-detail-tabs" role="group" aria-label="Result view">
                  <button
                    type="button"
                    aria-pressed={detailTab === 'trace'}
                    onClick={() => setDetailTab('trace')}
                  >
                    <Terminal size={15} aria-hidden="true" /> Execution trace{' '}
                    <span>{result.trace.length}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={detailTab === 'assertions'}
                    onClick={() => setDetailTab('assertions')}
                  >
                    <ListChecks size={15} aria-hidden="true" /> Assertions{' '}
                    <span>{result.assertions.length}</span>
                  </button>
                </div>
                {detailTab === 'trace' ? (
                  <ol className="rl-trace" aria-label="Execution trace">
                    {result.trace.map((step, index) => (
                      <li key={`${step.step}-${index}`}>
                        <span className="rl-trace-number">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div>
                          <span className="rl-trace-kind">{label(step.kind)}</span>
                          <p>{step.message}</p>
                          {step.data !== undefined && (
                            <details>
                              <summary>Inspect payload</summary>
                              <pre>{readable(step.data)}</pre>
                            </details>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <ul className="rl-assertions" aria-label="Assertions">
                    {result.assertions.map((assertion, index) => (
                      <li key={`${assertion.name}-${index}`}>
                        <span className="rl-sr-only">{assertion.passed ? 'Passed' : 'Failed'}</span>
                        {assertion.passed ? (
                          <CheckCircle2 size={17} className="rl-positive" aria-hidden="true" />
                        ) : (
                          <XCircle size={17} className="rl-negative" aria-hidden="true" />
                        )}
                        <div>
                          <strong>{assertion.name}</strong>
                          <p>{assertion.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="rl-outcome">
                  <span className="rl-eyebrow">OBSERVED OUTCOME</span>
                  <pre>{label(result.outcome)}</pre>
                  {result.answer && <p className="rl-result-answer">{result.answer}</p>}
                  {result.error && <p className="rl-result-error">{result.error}</p>}
                  <span className="rl-runtime">
                    <Clock3 size={13} aria-hidden="true" /> {result.latencyMs.toFixed(3)} ms · local
                    execution
                  </span>
                </div>
              </>
            ) : (
              <div className="rl-before-run">
                <div className="rl-input-label">
                  <Terminal size={15} aria-hidden="true" />
                  <span>SCENARIO INPUT</span>
                </div>
                <pre>{readable(selected?.input)}</pre>
                <div className="rl-expected">
                  <span className="rl-eyebrow">EXPECTED BEHAVIOR</span>
                  <p>{readable(selected?.expected)}</p>
                </div>
                <p className="rl-run-prompt">
                  <Play size={14} aria-hidden="true" />
                  Run the suite to inspect the trace and assertions.
                </p>
              </div>
            )}
          </section>
        </div>

        <div className="rl-workbench-footer">
          <p aria-live="polite">
            {report
              ? `${report.summary.passed} of ${report.summary.total} scenarios passed in ${label(report.mode)} mode.`
              : 'Ready when you are. The evaluation runs entirely in your browser.'}
          </p>
          <button
            type="button"
            className="rl-export"
            disabled={!report || running}
            onClick={exportReport}
          >
            <ArrowDownToLine size={15} aria-hidden="true" />
            Export JSON
          </button>
        </div>
      </section>

      <section className="rl-context" aria-label="How to interpret these results">
        <div>
          <span className="rl-eyebrow">WHAT THIS DEMONSTRATES</span>
          <h2>Trust needs a paper trail.</h2>
          <p>
            Each scenario replays a fixed proposal through the same runtime. The guarded
            configuration validates it before allowing an action; assertions then check what
            actually happened.
          </p>
        </div>
        <div className="rl-caveat">
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <h3>A runtime test, not a model leaderboard.</h3>
            <p>
              These results describe curated fixtures. They do not measure an AI model’s accuracy or
              prove that every attack is blocked. Run the separate live-model CLI to collect
              model-specific evidence.
            </p>
            <a
              href="https://github.com/ntvrli-app/resume-portfolio/tree/feat/engineering-portfolio/docs"
              target="_blank"
              rel="noreferrer"
            >
              Read the source & methodology <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </section>
  );
}
