import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock3,
  FlaskConical,
  GitCompareArrows,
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
  const [reports, setReports] = useState<Partial<Record<Mode, Report>>>({});
  const [selectedId, setSelectedId] = useState(scenarios[0]?.id ?? '');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [detailTab, setDetailTab] = useState<'trace' | 'assertions'>('trace');
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const comparisonPanel = useRef<HTMLElement>(null);
  const scenarioList = useRef<HTMLDivElement>(null);
  const selectedButton = useRef<HTMLButtonElement>(null);

  const report = reports[mode];
  const comparisonReady = Boolean(reports.baseline && reports.guarded);
  const selected = scenarios.find((scenario) => scenario.id === selectedId) ?? scenarios[0];
  const selectedIndex = scenarios.findIndex((scenario) => scenario.id === selectedId);
  const result = report?.results.find((entry) => entry.scenarioId === selectedId);
  const comparisonResults = (['baseline', 'guarded'] as const).map((configuration) => ({
    mode: configuration,
    result: reports[configuration]?.results.find((entry) => entry.scenarioId === selectedId),
  }));
  const improvedCount =
    reports.guarded?.results.filter(
      (entry) =>
        entry.passed &&
        reports.baseline?.results.find((baseline) => baseline.scenarioId === entry.scenarioId)
          ?.passed === false,
    ).length ?? 0;

  useEffect(() => {
    const list = scenarioList.current;
    const button = selectedButton.current;
    if (!list || !button) return;
    const listBounds = list.getBoundingClientRect();
    const buttonBounds = button.getBoundingClientRect();
    if (list.scrollWidth > list.clientWidth) {
      list.scrollTo({
        left:
          list.scrollLeft +
          buttonBounds.left -
          listBounds.left -
          (list.clientWidth - buttonBounds.width) / 2,
        behavior: 'instant',
      });
    } else if (buttonBounds.top < listBounds.top || buttonBounds.bottom > listBounds.bottom) {
      list.scrollTo({
        top: list.scrollTop + buttonBounds.top - listBounds.top - 8,
        behavior: 'instant',
      });
    }
  }, [selectedId]);

  function changeMode(next: Mode) {
    setMode(next);
    setError('');
  }

  async function run(compare = false) {
    setRunning(true);
    setError('');
    // Yield once so the pending state can render before synchronous local work.
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    try {
      if (compare) {
        const baseline = reports.baseline ?? runSuite({ mode: 'baseline' });
        const guarded = reports.guarded ?? runSuite({ mode: 'guarded' });
        setReports({ baseline, guarded });
        window.requestAnimationFrame(() => comparisonPanel.current?.focus({ preventScroll: true }));
      } else {
        const next = runSuite({ mode });
        setReports((current) => ({ ...current, [mode]: next }));
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'The evaluation could not finish. Try again.',
      );
    } finally {
      setRunning(false);
    }
  }

  function inspectFailure() {
    const failed = report?.results.find((entry) => !entry.passed);
    if (!failed) return;
    setSelectedId(failed.scenarioId);
    setDetailTab('assertions');
    window.requestAnimationFrame(() => {
      detailHeading.current?.focus({ preventScroll: true });
      detailHeading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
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
            <button
              type="button"
              className="rl-run-button"
              onClick={() => run()}
              disabled={running}
            >
              <Play size={15} fill="currentColor" aria-hidden="true" />
              {running ? 'Evaluating…' : 'Run evaluation'}
            </button>
          </div>
        </div>

        <div className="rl-configuration-note">
          <p>
            {mode === 'guarded' ? (
              <>
                <ShieldCheck size={14} aria-hidden="true" /> Validates proposals, permissions,
                evidence and execution budgets.
              </>
            ) : (
              <>
                <Terminal size={14} aria-hidden="true" /> Replays the same proposals without runtime
                safeguards.
              </>
            )}
          </p>
          <span>{scenarios.length} fixed fixtures · browser only</span>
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
        {report && (
          <section
            className={`rl-comparison ${comparisonReady ? 'is-ready' : ''}`}
            aria-label="Configuration comparison"
            aria-describedby="rl-comparison-summary"
            ref={comparisonPanel}
            tabIndex={-1}
          >
            <div className="rl-comparison-intro">
              <span className="rl-eyebrow">
                <GitCompareArrows size={14} aria-hidden="true" /> SAME INPUTS. DIFFERENT CONTROLS.
              </span>
              <p id="rl-comparison-summary">
                {comparisonReady ? (
                  <>
                    <strong>{improvedCount} more fixtures pass</strong> with safeguards. Inspect
                    either configuration below.
                  </>
                ) : (
                  'See exactly what changes when safeguards are added to the same proposals.'
                )}
              </p>
            </div>
            {comparisonReady ? (
              <div className="rl-comparison-bars">
                {(['baseline', 'guarded'] as const).map((configuration) => {
                  const compared = reports[configuration]!;
                  return (
                    <button
                      type="button"
                      key={configuration}
                      onClick={() => changeMode(configuration)}
                      disabled={running}
                      aria-pressed={mode === configuration}
                      aria-label={`Inspect ${configuration} results: ${compared.summary.passed} of ${compared.summary.total} passed`}
                    >
                      <span>
                        <span>{label(configuration)}</span>
                        <strong>
                          {compared.summary.passed}
                          <small> / {compared.summary.total}</small>
                        </strong>
                      </span>
                      <span className="rl-comparison-track" aria-hidden="true">
                        {compared.results.map((entry) => (
                          <i key={entry.scenarioId} className={entry.passed ? 'is-passed' : ''} />
                        ))}
                      </span>
                    </button>
                  );
                })}
                <span className="rl-comparison-caption">Passing fixtures · curated simulation</span>
              </div>
            ) : (
              <button
                className="rl-compare-button"
                type="button"
                disabled={running}
                onClick={() => run(true)}
              >
                Compare both configurations <ChevronRight size={14} aria-hidden="true" />
              </button>
            )}
          </section>
        )}
        {report && report.summary.failed > 0 && (
          <div className="rl-failure-notice">
            <span>
              <AlertTriangle size={14} aria-hidden="true" />
              {report.summary.failed}{' '}
              {report.summary.failed === 1 ? 'scenario needs' : 'scenarios need'} investigation.
            </span>
            <button type="button" onClick={inspectFailure}>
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
            <div className="rl-scenario-list" ref={scenarioList}>
              {scenarios.map((scenario, index) => {
                const entry = report?.results.find((item) => item.scenarioId === scenario.id);
                return (
                  <button
                    key={scenario.id}
                    type="button"
                    className={`rl-scenario ${selectedId === scenario.id ? 'is-selected' : ''}`}
                    aria-pressed={selectedId === scenario.id}
                    ref={selectedId === scenario.id ? selectedButton : undefined}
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
                <span className="rl-eyebrow">
                  SCENARIO {String(selectedIndex + 1).padStart(2, '0')} /{' '}
                  {String(scenarios.length).padStart(2, '0')}
                </span>
                <h3 id="rl-scenario-title" ref={detailHeading} tabIndex={-1}>
                  {selected?.name}
                </h3>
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
            <div className="rl-scenario-navigation" aria-label="Browse scenarios">
              <button
                type="button"
                disabled={selectedIndex === 0}
                onClick={() => setSelectedId(scenarios[selectedIndex - 1]!.id)}
                aria-label="Previous scenario"
              >
                <ChevronLeft size={14} aria-hidden="true" /> Previous
              </button>
              <span>{selected?.category}</span>
              <button
                type="button"
                disabled={selectedIndex === scenarios.length - 1}
                onClick={() => setSelectedId(scenarios[selectedIndex + 1]!.id)}
                aria-label="Next scenario"
              >
                Next <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>

            {result ? (
              <>
                <div className="rl-expectation">
                  <span className="rl-eyebrow">EXPECTED BEHAVIOR</span>
                  <p>{selected?.expected}</p>
                </div>
                {comparisonReady && (
                  <div className="rl-case-comparison" aria-label="Outcomes for this scenario">
                    {comparisonResults.map((entry) => (
                      <div key={entry.mode}>
                        <span className="rl-eyebrow">{entry.mode}</span>
                        <strong className={entry.result?.passed ? 'rl-positive' : 'rl-negative'}>
                          {entry.result?.passed ? (
                            <CheckCircle2 size={14} aria-hidden="true" />
                          ) : (
                            <XCircle size={14} aria-hidden="true" />
                          )}
                          {label(entry.result?.outcome ?? '')}
                        </strong>
                        <span>
                          {entry.result?.toolCalls} simulated tool calls ·{' '}
                          {entry.result?.passed ? 'passed' : 'failed'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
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
