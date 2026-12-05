import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Database,
  FileCheck2,
  GitBranch,
  History,
  LockKeyhole,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
  UserRound,
} from 'lucide-react';
import {
  changeReasons,
  reviewEvidence,
  type ChangeReason,
  type DemoRole,
  type EvidenceId,
  type ReviewCommand,
  type ReviewState,
} from '../../worker/review-types';
import {
  commandReview,
  readReview,
  rememberedSession,
  rememberSession,
  ReviewApiError,
  startReview,
  type ReviewSession,
} from '../lib/review-client';
import './review.css';

type CommandInput = ReviewCommand extends infer C
  ? C extends ReviewCommand
    ? Omit<C, 'commandId' | 'expectedRevision'>
    : never
  : never;
type LastCommand = { command: ReviewCommand; role: DemoRole };
type Receipt = {
  request: { action: string; role: DemoRole; expectedRevision: number; commandId: string };
  response: Record<string, unknown>;
};
const statusLabels: Record<ReviewState['status'], string> = {
  draft: 'Preparing evidence',
  in_review: 'Awaiting review',
  changes_requested: 'Changes requested',
  accepted: 'Accepted',
};
const roleLabels = { author: 'Producer', reviewer: 'Reviewer', system: 'System' };
const source = 'https://github.com/ntvrli-app/resume-portfolio/tree/feat/engineering-portfolio';

function time(value: string) {
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ReviewLab() {
  const [session, setSession] = useState<ReviewSession | null>(() => rememberedSession());
  const [state, setState] = useState<ReviewState | null>(null);
  const [role, setRole] = useState<DemoRole>('author');
  const [selection, setSelection] = useState<EvidenceId[]>([]);
  const [reason, setReason] = useState<ChangeReason>('missing_evidence');
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [stale, setStale] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [lastCommand, setLastCommand] = useState<LastCommand | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const operation = useRef(false);
  const workspaceHeading = useRef<HTMLHeadingElement>(null);

  function apply(next: ReviewState) {
    setState(next);
    setSelection(next.draft.evidenceIds);
    setSelectedVersion(next.activeSubmissionVersion ?? next.submissions.at(-1)?.version ?? null);
    setStale(false);
  }

  useEffect(() => {
    if (!session) return;
    let active = true;
    setBusy('Restoring your demo…');
    readReview(session, 'author')
      .then((result) => {
        if (active) apply(result.state);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (
          cause instanceof ReviewApiError &&
          ['SESSION_EXPIRED', 'UNAUTHORIZED', 'NOT_FOUND'].includes(cause.detail.error.code)
        ) {
          rememberSession(null);
          setSession(null);
          setState(null);
          setNotice('Your previous demo has ended. Start a new one whenever you’re ready.');
        } else {
          setError(
            'Your saved demo could not be loaded. Check your connection and try refreshing it.',
          );
        }
      })
      .finally(() => {
        if (active) setBusy('');
      });
    return () => {
      active = false;
    };
  }, [session]);

  async function begin() {
    if (operation.current) return;
    operation.current = true;
    setBusy('Opening your demo…');
    setError('');
    setNotice('');
    try {
      const created = await startReview();
      const next: ReviewSession = {
        sessionId: created.sessionId,
        expiresAt: created.expiresAt,
        capabilities: created.capabilities,
      };
      rememberSession(next);
      setSession(next);
      apply(created.state);
      setRole('author');
      setReceipt(null);
      setLastCommand(null);
      setUncertain(false);
      setNotice('Demo ready. Submit the starting evidence, then switch to Reviewer.');
      requestAnimationFrame(() => workspaceHeading.current?.focus({ preventScroll: true }));
    } catch (cause) {
      setError(
        cause instanceof ReviewApiError
          ? cause.message
          : 'The demo could not be opened. Check your connection and try again.',
      );
    } finally {
      setBusy('');
      operation.current = false;
    }
  }

  async function refresh() {
    if (!session || operation.current) return;
    operation.current = true;
    setBusy('Refreshing the saved state…');
    setError('');
    try {
      const result = await readReview(session, role);
      apply(result.state);
      setUncertain(false);
      setNotice('Showing the latest saved state. Review it before your next action.');
    } catch (cause) {
      setError(
        cause instanceof ReviewApiError
          ? cause.message
          : 'The latest state could not be loaded. Please try again.',
      );
    } finally {
      setBusy('');
      operation.current = false;
    }
  }

  async function execute(item: LastCommand) {
    if (!session || operation.current) return;
    operation.current = true;
    setBusy('Saving the decision…');
    setError('');
    setNotice('');
    setLastCommand(item);
    setUncertain(false);
    const request = {
      action: item.command.action,
      role: item.role,
      expectedRevision: item.command.expectedRevision,
      commandId: item.command.commandId,
    };
    try {
      const result = await commandReview(session, item.role, item.command);
      setReceipt({
        request,
        response: {
          status: 200,
          replayed: result.replayed,
          revision: result.state.revision,
          workflowStatus: result.state.status,
          submissions: result.state.submissions.length,
          historyEntries: result.state.history.length,
        },
      });
      // A replay returns the original receipt; fetch current state rather than rewinding the UI.
      const latest = result.replayed ? await readReview(session, role) : result;
      apply(latest.state);
      setNotice(
        result.replayed
          ? 'The original result was returned. No duplicate decision was added.'
          : item.command.action === 'submit'
            ? 'Version submitted. Switch to Reviewer to inspect the frozen evidence.'
            : item.command.action === 'request_changes'
              ? 'Changes requested. Switch to Producer to improve the next version.'
              : item.command.action === 'accept'
                ? 'The reviewer accepted this version. Earlier versions and decisions are preserved.'
                : 'Draft saved. Submit it when you’re ready for review.',
      );
    } catch (cause) {
      if (cause instanceof ReviewApiError) {
        setReceipt({ request, response: { status: cause.status, ...cause.detail } });
        // A gateway/server failure may arrive after a commit. Keep the original retry key.
        const unconfirmed = cause.status >= 500;
        setUncertain(unconfirmed);
        setError(
          unconfirmed
            ? 'The server could not confirm the result. Retry this exact request safely, or refresh to inspect the saved state.'
            : cause.message,
        );
        setStale(['STALE_REVISION', 'STALE_SUBMISSION'].includes(cause.detail.error.code));
      } else {
        setReceipt({ request, response: { status: 'No response received' } });
        setUncertain(true);
        setError(
          'The result could not be confirmed. Retry this exact request safely, or refresh to inspect the saved state.',
        );
      }
    } finally {
      setBusy('');
      operation.current = false;
    }
  }

  function act(input: CommandInput, actingRole = role) {
    if (!state) return;
    void execute({
      role: actingRole,
      command: {
        ...input,
        commandId: crypto.randomUUID(),
        expectedRevision: state.revision,
      } as ReviewCommand,
    });
  }

  const submission = state?.submissions.find((item) => item.version === selectedVersion);
  const currentSubmission = state?.submissions.find(
    (item) => item.version === state.activeSubmissionVersion,
  );
  const editable = state?.status === 'draft' || state?.status === 'changes_requested';
  const dirty = Boolean(
    state && [...selection].sort().join() !== [...state.draft.evidenceIds].sort().join(),
  );
  const currentEvidence =
    role === 'author' && editable
      ? selection
      : (currentSubmission?.evidenceIds ?? state?.draft.evidenceIds ?? []);
  const missing = reviewEvidence.filter((item) => !currentEvidence.includes(item.id));
  const disabled = Boolean(busy) || stale || uncertain;

  return (
    <section className="review-lab" aria-labelledby="review-title">
      <header className="rv-intro">
        <span className="rv-eyebrow">
          <GitBranch size={15} aria-hidden="true" /> EXPERIMENT 03 / SYSTEMS & DATA
        </span>
        <h1 id="review-title">
          Review Workflow Lab<span>.</span>
        </h1>
        <p>
          From “done” to accepted. Take a piece of work through evidence, independent review, and a
          revision that leaves its history intact.
        </p>
      </header>

      <div className="rv-provenance">
        <Database size={17} aria-hidden="true" />
        <strong>Real server. Synthetic work.</strong>
        <span>
          Saved in an isolated SQLite demo session. No account or personal information needed.
        </span>
      </div>

      {!state ? (
        <section className="rv-start" aria-labelledby="rv-start-title">
          <div className="rv-start-copy">
            <span className="rv-eyebrow">YOUR BRIEF</span>
            <h2 id="rv-start-title">Is the help centre ready?</h2>
            <p>
              A fictional team is reviewing an interface update. The starting version includes
              keyboard checks, but two pieces of evidence are missing.
            </p>
            <ol>
              <li>
                <span>01</span> Submit the first version.
              </li>
              <li>
                <span>02</span> Review it and request missing evidence.
              </li>
              <li>
                <span>03</span> Improve, resubmit, and accept.
              </li>
            </ol>
            <button
              className="rv-button rv-primary"
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void begin()}
            >
              Start a review demo <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="rv-start-art" aria-hidden="true">
            <div className="rv-art-version">
              <FileCheck2 size={23} />
              <span>VERSION 01</span>
              <strong>Ready for review.</strong>
              <i>
                <Check size={13} /> Keyboard navigation
              </i>
              <i className="rv-art-missing">+ Contrast evidence</i>
              <i className="rv-art-missing">+ Screen reader evidence</i>
            </div>
            <span className="rv-art-note">
              <History size={16} /> Every version has a story.
            </span>
          </div>
        </section>
      ) : (
        <section className="rv-workbench" aria-labelledby="rv-workspace-title">
          <div className="rv-toolbar">
            <div>
              <span className="rv-eyebrow">SYNTHETIC TEAM / HELP CENTRE UPDATE</span>
              <h2 id="rv-workspace-title" ref={workspaceHeading} tabIndex={-1}>
                A decision worth tracing.
              </h2>
            </div>
            <span className={`rv-status rv-status-${state.status}`}>
              <span />
              {statusLabels[state.status]}
            </span>
          </div>

          <div className="rv-role-bar">
            <div className="rv-role-control" role="group" aria-label="Demo role">
              <button
                type="button"
                aria-pressed={role === 'author'}
                disabled={Boolean(busy)}
                onClick={() => setRole('author')}
              >
                <UserRound size={15} aria-hidden="true" />
                Producer
              </button>
              <button
                type="button"
                aria-pressed={role === 'reviewer'}
                disabled={Boolean(busy)}
                onClick={() => setRole('reviewer')}
              >
                <ShieldCheck size={15} aria-hidden="true" />
                Reviewer
              </button>
            </div>
            <p>
              Try both roles. The server checks each role’s demo capability; these are simulated
              people.
            </p>
          </div>

          <div className="rv-workspace-grid">
            <div className="rv-task-panel">
              <div className="rv-panel-heading">
                <span className="rv-eyebrow">
                  {role === 'author' ? '01 / PREPARE & SUBMIT' : '02 / INSPECT & DECIDE'}
                </span>
                <h3>
                  {role === 'author' && editable
                    ? 'Build the evidence.'
                    : role === 'reviewer' && state.status === 'in_review'
                      ? `Review version ${state.activeSubmissionVersion}.`
                      : 'The current work.'}
                </h3>
                <p>
                  Acceptance requires all three verification records. These records are illustrative
                  fixtures, not an accessibility audit.
                </p>
              </div>

              {state.status === 'changes_requested' && (
                <div className="rv-change-note">
                  <History size={17} aria-hidden="true" />
                  <div>
                    <strong>The reviewer requested changes</strong>
                    <p>
                      {state.changeReason
                        ? changeReasons[state.changeReason]
                        : 'Prepare a fresh version for review.'}
                    </p>
                  </div>
                </div>
              )}

              <fieldset
                className="rv-evidence"
                disabled={disabled || role !== 'author' || !editable}
              >
                <legend>
                  {role === 'author' && editable
                    ? 'Evidence to include'
                    : 'Evidence in this version'}
                </legend>
                {reviewEvidence.map((item) => (
                  <label
                    key={item.id}
                    className={
                      currentEvidence.includes(item.id)
                        ? 'rv-evidence-item is-included'
                        : 'rv-evidence-item'
                    }
                  >
                    <input
                      type="checkbox"
                      checked={currentEvidence.includes(item.id)}
                      onChange={(event) =>
                        setSelection((items) =>
                          event.target.checked
                            ? [...items, item.id]
                            : items.filter((id) => id !== item.id),
                        )
                      }
                    />
                    <span>
                      <strong>{item.title}</strong>
                      <small>{item.detail}</small>
                    </span>
                    {currentEvidence.includes(item.id) && <Check size={16} aria-hidden="true" />}
                  </label>
                ))}
              </fieldset>

              <div className="rv-completeness">
                <span>{currentEvidence.length} of 3 records included</span>
                <span>
                  {missing.length
                    ? `${missing.length} missing for acceptance`
                    : 'Evidence set complete'}
                </span>
              </div>

              {role === 'author' && editable ? (
                <div className="rv-actions">
                  <button
                    type="button"
                    className="rv-button rv-secondary"
                    disabled={disabled || !dirty}
                    onClick={() => act({ action: 'edit', evidenceIds: selection })}
                  >
                    Save evidence
                  </button>
                  <button
                    type="button"
                    className="rv-button rv-primary"
                    disabled={disabled || dirty || state.draft.evidenceIds.length === 0}
                    onClick={() => act({ action: 'submit' })}
                  >
                    Submit version {state.submissions.length + 1}
                    <Send size={15} aria-hidden="true" />
                  </button>
                  {dirty && <p>Save your evidence selection before submitting.</p>}
                </div>
              ) : role === 'reviewer' && state.status === 'in_review' && currentSubmission ? (
                <div className="rv-review-actions">
                  <label htmlFor="rv-reason">Reason for requesting changes</label>
                  <select
                    id="rv-reason"
                    value={reason}
                    onChange={(event) => setReason(event.target.value as ChangeReason)}
                    disabled={disabled}
                  >
                    <option value="missing_evidence">Missing verification evidence</option>
                    <option value="verification_needed">Evidence needs another check</option>
                  </select>
                  <div className="rv-actions">
                    <button
                      type="button"
                      className="rv-button rv-secondary"
                      disabled={disabled}
                      onClick={() =>
                        act({
                          action: 'request_changes',
                          submissionVersion: currentSubmission.version,
                          reason,
                        })
                      }
                    >
                      Request changes
                    </button>
                    <button
                      type="button"
                      className="rv-button rv-primary"
                      disabled={disabled}
                      onClick={() =>
                        act({ action: 'accept', submissionVersion: currentSubmission.version })
                      }
                    >
                      Accept version {currentSubmission.version}
                      <CheckCircle2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                  {missing.length > 0 && (
                    <p className="rv-action-help">
                      Accepting now will be rejected by the server because evidence is missing.
                      Request changes to continue.
                    </p>
                  )}
                </div>
              ) : state.status === 'accepted' ? (
                <div className="rv-finished">
                  <CheckCircle2 size={22} aria-hidden="true" />
                  <div>
                    <strong>Version {state.activeSubmissionVersion} accepted.</strong>
                    <p>
                      The submitted evidence and decision history remain available for inspection.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rv-waiting">
                  <LockKeyhole size={18} aria-hidden="true" />
                  <p>
                    {role === 'author'
                      ? 'This version is frozen. Switch to Reviewer to record the next decision.'
                      : 'The producer is preparing the work. Switch to Producer to save and submit a version.'}
                  </p>
                  <button
                    className="rv-text-button"
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => setRole(role === 'author' ? 'reviewer' : 'author')}
                  >
                    Switch to {role === 'author' ? 'Reviewer' : 'Producer'}
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <aside className="rv-record-panel" aria-label="Preserved versions and decision history">
              <div className="rv-panel-heading">
                <span className="rv-eyebrow">THE RECORD</span>
                <h3>Nothing gets overwritten.</h3>
                <p>
                  Each submission freezes its evidence. Decisions keep their role, time, and
                  version.
                </p>
              </div>
              {state.submissions.length ? (
                <div className="rv-versions">
                  <div
                    className="rv-version-buttons"
                    role="group"
                    aria-label="Inspect submitted version"
                  >
                    {state.submissions.map((item) => (
                      <button
                        type="button"
                        key={item.version}
                        aria-pressed={selectedVersion === item.version}
                        onClick={() => setSelectedVersion(item.version)}
                      >
                        Version {item.version}
                      </button>
                    ))}
                  </div>
                  {submission && (
                    <div className="rv-snapshot">
                      <div>
                        <LockKeyhole size={14} aria-hidden="true" />
                        <strong>Frozen version {submission.version}</strong>
                        <time dateTime={submission.submittedAt}>
                          {time(submission.submittedAt)}
                        </time>
                      </div>
                      <ul>
                        {reviewEvidence.map((item) => (
                          <li
                            key={item.id}
                            className={submission.evidenceIds.includes(item.id) ? 'is-present' : ''}
                          >
                            {submission.evidenceIds.includes(item.id) ? (
                              <Check size={14} aria-hidden="true" />
                            ) : (
                              <span className="rv-empty-check" aria-hidden="true" />
                            )}
                            <span>{item.title}</span>
                            <small>
                              {submission.evidenceIds.includes(item.id) ? 'Included' : 'Missing'}
                            </small>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rv-no-versions">
                  <FileCheck2 size={25} aria-hidden="true" />
                  <p>The first submitted version will appear here.</p>
                </div>
              )}
              <div className="rv-history">
                <h4>
                  <History size={15} aria-hidden="true" />
                  Decision history
                </h4>
                <ol tabIndex={0} aria-label="Decision history entries">
                  {[...state.history].reverse().map((item) => (
                    <li key={item.sequence}>
                      <span className="rv-history-dot" />
                      <div>
                        <p>{item.message}</p>
                        <span>
                          {roleLabels[item.role]}
                          <i>·</i>
                          <time dateTime={item.at}>{time(item.at)}</time>
                          {item.submissionVersion !== null && (
                            <>
                              <i>·</i>v{item.submissionVersion}
                            </>
                          )}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
          </div>

          <div className="rv-session-bar">
            <span>
              <Clock3 size={14} aria-hidden="true" />
              Demo expires at {time(state.expiresAt)} · temporary synthetic records
            </span>
            <button
              type="button"
              className="rv-text-button"
              disabled={Boolean(busy)}
              onClick={() => void refresh()}
            >
              <RefreshCw size={14} aria-hidden="true" />
              Refresh saved state
            </button>
            <button
              type="button"
              className="rv-text-button"
              disabled={Boolean(busy)}
              onClick={() => void begin()}
            >
              Start over
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      <div className="rv-feedback" aria-live="polite" aria-atomic="true">
        {busy ? (
          <p className="rv-pending">
            <RefreshCw size={16} aria-hidden="true" />
            {busy}
          </p>
        ) : notice ? (
          <p className="rv-notice">
            <CheckCircle2 size={16} aria-hidden="true" />
            {notice}
          </p>
        ) : null}
      </div>
      {error && (
        <div className="rv-error" role="alert">
          <strong>
            {stale ? 'This view is out of date.' : 'The request did not complete as expected.'}
          </strong>
          <p>{error}</p>
          <div>
            {session && (
              <button
                type="button"
                className="rv-button rv-secondary"
                disabled={Boolean(busy)}
                onClick={() => void refresh()}
              >
                Refresh saved state
              </button>
            )}
            {uncertain && lastCommand && (
              <button
                type="button"
                className="rv-button rv-secondary"
                disabled={Boolean(busy)}
                onClick={() => void execute(lastCommand)}
              >
                Retry exact request
              </button>
            )}
          </div>
        </div>
      )}

      {state && (
        <details className="rv-inspector">
          <summary>
            <span>
              <Terminal size={17} aria-hidden="true" />
              Inspect the engineering
            </span>
            <ChevronDown size={17} aria-hidden="true" />
          </summary>
          <div className="rv-inspector-body">
            <div className="rv-inspector-intro">
              <h3>Follow the actual request.</h3>
              <p>
                Commands carry the revision they expect and a unique retry key. The server verifies
                the demo role, checks the transition, and records the result in a transaction.
              </p>
              <dl>
                <div>
                  <dt>Current revision</dt>
                  <dd>{state.revision}</dd>
                </div>
                <div>
                  <dt>Saved decisions</dt>
                  <dd>{state.history.length}</dd>
                </div>
                <div>
                  <dt>Storage</dt>
                  <dd>SQLite / Durable Object</dd>
                </div>
              </dl>
            </div>
            <div className="rv-inspector-actions">
              {lastCommand && (
                <button
                  type="button"
                  className="rv-button rv-secondary"
                  disabled={Boolean(busy)}
                  onClick={() => void execute(lastCommand)}
                >
                  Replay last request
                  <RefreshCw size={14} aria-hidden="true" />
                </button>
              )}
              {state.status === 'in_review' && currentSubmission && (
                <button
                  type="button"
                  className="rv-button rv-secondary"
                  disabled={disabled}
                  onClick={() =>
                    act(
                      { action: 'accept', submissionVersion: currentSubmission.version },
                      'author',
                    )
                  }
                >
                  Test producer’s review boundary
                  <ShieldCheck size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            {receipt ? (
              <pre aria-label="Last request and server receipt">
                {JSON.stringify(receipt, null, 2)}
              </pre>
            ) : (
              <p className="rv-inspector-empty">
                Make a decision to see its request and server receipt here. Capability tokens are
                never displayed.
              </p>
            )}
            <a href={`${source}/worker`} target="_blank" rel="noreferrer">
              Read the server implementation
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </details>
      )}

      <div className="rv-context">
        <div>
          <ShieldCheck size={20} aria-hidden="true" />
          <p>
            This is an original, bounded public example. Conduct’s broader workflow and private
            implementation are described separately.
          </p>
        </div>
        <a href="/conduct">
          Explore the Conduct case study
          <ArrowRight size={15} aria-hidden="true" />
        </a>
        <a href="/engineering">
          See the skills and evidence
          <ArrowRight size={15} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
