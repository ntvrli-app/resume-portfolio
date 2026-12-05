import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CircleAlert,
  FileCheck2,
  FileText,
  Fingerprint,
  GitBranch,
  Layers3,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
} from 'lucide-react';
import './conduct.css';

const workflow = [
  { name: 'Direction', detail: 'Why the work matters' },
  { name: 'Projects', detail: 'How it is organized' },
  { name: 'Outputs & evidence', detail: 'What was delivered' },
  { name: 'Independent review', detail: 'Who can accept it' },
  { name: 'Closure & follow-up', detail: 'What still needs to happen' },
];

const walkthrough = [
  {
    label: 'Submit v1',
    state: 'Awaiting independent review',
    version: 'Version 1',
    actor: 'Contributor',
    title: 'A submission becomes a fixed record.',
    body: 'The contributor submits the output with its evidence. That version preserves what was sent for review, so later edits cannot silently change the reviewer’s reference point.',
    principle: 'A review needs a stable object to review.',
    outcome: 'Submitted',
    Icon: FileText,
  },
  {
    label: 'Request changes',
    state: 'Revision requested',
    version: 'Version 1',
    actor: 'Separate reviewer',
    title: 'Review creates a decision, not just a comment.',
    body: 'A separate, eligible reviewer requests a revision. The submitted version stays in the record while the contributor addresses the feedback.',
    principle: 'Submitting work and accepting work are separate responsibilities.',
    outcome: 'Changes requested',
    Icon: UserRoundCheck,
  },
  {
    label: 'Submit v2',
    state: 'Corrected version submitted',
    version: 'Version 2',
    actor: 'Contributor',
    title: 'The correction gets its own version.',
    body: 'The contributor submits corrected work as version 2. The earlier submission and review decision remain distinguishable from the new version.',
    principle: 'A revision should add to the history, not erase it.',
    outcome: 'Resubmitted',
    Icon: GitBranch,
  },
  {
    label: 'Accept v2',
    state: 'Corrected version accepted',
    version: 'Version 2',
    actor: 'Separate reviewer',
    title: 'Acceptance belongs to a specific version.',
    body: 'The reviewer accepts the corrected submission. The decision refers to version 2 and its evidence, preserving the distinction between the original attempt and the accepted work.',
    principle: 'Acceptance is a recorded decision with an identifiable subject.',
    outcome: 'Accepted',
    Icon: FileCheck2,
  },
  {
    label: 'Check closure',
    state: 'Closure still blocked',
    version: 'Version 2',
    actor: 'Closure readiness check',
    title: 'Accepted does not automatically mean closed.',
    body: 'In the documented walkthrough, closure remained blocked pending the custodian requirement. Acceptance of the output did not bypass the remaining closure condition.',
    principle: 'A successful review must not erase an unresolved responsibility.',
    outcome: 'Custodian pending',
    Icon: LockKeyhole,
  },
];

const decisions = [
  {
    number: '01',
    Icon: Layers3,
    title: 'Put authority in the application boundary.',
    decision:
      'Cloudflare Workers handle application commands. Server-scoped transactions establish the relevant context in Neon PostgreSQL, with row-level security as part of the data boundary.',
    tradeoff:
      'This requires deliberate transaction and policy design. Hiding a control in the interface is not a substitute for checking authority on the server.',
  },
  {
    number: '02',
    Icon: Fingerprint,
    title: 'Keep the review record stable.',
    decision:
      'Versioned submissions freeze their content and evidence. A separate eligible reviewer can request changes or accept a specific submission.',
    tradeoff:
      'Versioning adds more states to explain and maintain. It also makes it possible to distinguish what was submitted, what changed, and what was actually accepted.',
  },
  {
    number: '03',
    Icon: Sparkles,
    title: 'Give AI context without database authority.',
    decision:
      'Connie is the contextual AI assistant. Inference runs in a separate private Worker without business database credentials; consequential commands cross the application’s prepare-and-confirm boundary.',
    tradeoff:
      'Confirmation introduces an extra step. Current authority and versions are rechecked before execution, so an earlier proposal is not treated as permanent permission.',
  },
  {
    number: '04',
    Icon: ShieldCheck,
    title: 'Treat closure as its own decision.',
    decision:
      'Independent acceptance and closure readiness are distinct. A remaining custodian requirement can keep closure blocked even after an output has been accepted.',
    tradeoff:
      'A single “done” status would be simpler. Separate states make unresolved responsibility visible and preserve a route into follow-up.',
  },
];

export default function ConductCaseStudy() {
  const [selectedStep, setSelectedStep] = useState(0);
  const current = walkthrough[selectedStep];

  return (
    <article className="conduct-case" aria-labelledby="conduct-title">
      <div className="conduct-shell">
        <nav className="conduct-breadcrumb" aria-label="Breadcrumb">
          <a href="/">
            <ArrowLeft size={14} aria-hidden="true" /> Portfolio
          </a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Conduct</span>
        </nav>

        <header className="conduct-hero">
          <div className="conduct-hero-copy">
            <p className="conduct-eyebrow">
              <span className="conduct-dot" /> PRODUCT CASE STUDY / BUSINESS SOFTWARE
            </p>
            <h1 id="conduct-title">
              Conduct<span>.</span>
            </h1>
            <p className="conduct-hero-statement">From direction to accountable delivery.</p>
            <p className="conduct-lead">
              I built the software that connects organizational direction to projects, delivered
              work, evidence, independent review, and the responsibilities that remain after
              acceptance.
            </p>
            <a className="conduct-link" href="#conduct-walkthrough">
              Follow a decision through the system <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
          <div
            className="conduct-hero-art"
            aria-label="Acceptance and closure are separate decisions"
          >
            <div className="conduct-art-top">
              <span>THE DISTINCTION THAT MATTERS</span>
              <Fingerprint size={19} aria-hidden="true" />
            </div>
            <div className="conduct-art-record">
              <span className="conduct-art-version">OUTPUT / VERSION 02</span>
              <FileCheck2 size={33} strokeWidth={1.3} aria-hidden="true" />
              <strong>Work accepted.</strong>
              <span className="conduct-art-status">
                <Check size={12} aria-hidden="true" /> Independent review complete
              </span>
            </div>
            <div className="conduct-art-connector" aria-hidden="true">
              <span />
              <ArrowDown size={16} />
              <span />
            </div>
            <div className="conduct-art-gate">
              <LockKeyhole size={21} aria-hidden="true" />
              <div>
                <strong>Closure still has a gate.</strong>
                <span>Custodian requirement unresolved</span>
              </div>
            </div>
            <p className="conduct-art-caption">
              Illustrative reconstruction of the documented synthetic walkthrough.
            </p>
          </div>
        </header>

        <dl className="conduct-facts">
          <div>
            <dt>My role</dt>
            <dd>Sole software creator & developer</dd>
          </div>
          <div>
            <dt>Company role</dt>
            <dd>Onwid co-founder</dd>
          </div>
          <div>
            <dt>Core platform</dt>
            <dd>Cloudflare Workers · Neon PostgreSQL</dd>
          </div>
        </dl>

        <nav className="conduct-page-nav" aria-label="Case study sections">
          <span>IN THIS CASE STUDY</span>
          <a href="#conduct-problem">The problem</a>
          <a href="#conduct-ownership">My contribution</a>
          <a href="#conduct-walkthrough">A working example</a>
          <a href="#conduct-decisions">Engineering decisions</a>
          <a href="#conduct-verification">Verification</a>
        </nav>

        <section
          className="conduct-section conduct-problem"
          id="conduct-problem"
          aria-labelledby="conduct-problem-title"
        >
          <div className="conduct-section-intro">
            <span className="conduct-eyebrow">01 / THE PROBLEM</span>
            <h2 id="conduct-problem-title">
              “Done” needs
              <br />
              more meaning.
            </h2>
          </div>
          <div className="conduct-section-copy">
            <p className="conduct-large-copy">
              A task can be marked complete while the important questions are still unanswered.
            </p>
            <p>
              What was delivered? Where is the evidence? Who had the authority to accept it? What
              responsibility remains? Conduct brings those questions into the workflow itself.
            </p>
            <p>
              The product connects the reason for the work with its execution, review and follow-up.
              The engineering challenge is keeping those relationships understandable while
              enforcing the decisions behind them.
            </p>
          </div>
        </section>

        <div
          className="conduct-system-overview"
          aria-label="Conduct connects five stages of organizational work"
        >
          <div className="conduct-overview-heading">
            <span className="conduct-eyebrow">ONE CONNECTED RECORD OF WORK</span>
            <span>Direction → delivery → follow-through</span>
          </div>
          <ol className="conduct-workflow">
            {workflow.map((item, index) => (
              <li key={item.name}>
                <span className="conduct-workflow-number">0{index + 1}</span>
                <h3>{item.name}</h3>
                <p>{item.detail}</p>
              </li>
            ))}
          </ol>
        </div>

        <section
          className="conduct-section conduct-ownership"
          id="conduct-ownership"
          aria-labelledby="conduct-ownership-title"
        >
          <div className="conduct-section-intro">
            <span className="conduct-eyebrow">02 / MY CONTRIBUTION</span>
            <h2 id="conduct-ownership-title">
              One developer.
              <br />
              The whole system.
            </h2>
          </div>
          <div className="conduct-section-copy">
            <p className="conduct-large-copy">
              I am Conduct’s sole software creator and developer, and a co-founder of Onwid.
            </p>
            <p>
              The methodology was developed separately from the software. My work is translating it
              into a usable product: connecting the interface, application behavior, data boundaries
              and checks into one system.
            </p>
            <div className="conduct-ownership-list">
              <div>
                <span>Product implementation</span>
                <p>
                  Projects, outputs and evidence, scoped roles, review, closure, follow-up, and
                  contextual AI.
                </p>
              </div>
              <div>
                <span>Application architecture</span>
                <p>
                  Cloudflare Workers, PostgreSQL boundaries, versioned submissions, and authority
                  checks around commands.
                </p>
              </div>
              <div>
                <span>Verification</span>
                <p>
                  Regression checks and documented synthetic walkthroughs, with incomplete
                  acceptance work kept explicit.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section
        className="conduct-walkthrough-section"
        id="conduct-walkthrough"
        aria-labelledby="conduct-walkthrough-title"
      >
        <div className="conduct-shell">
          <div className="conduct-walkthrough-heading">
            <div>
              <span className="conduct-eyebrow">03 / A WORKING EXAMPLE</span>
              <h2 id="conduct-walkthrough-title">
                A revision. An acceptance.
                <br />A boundary that holds.
              </h2>
            </div>
            <p>
              A reconstruction of the recorded 26 November 2026 hosted walkthrough, using synthetic
              data and two accounts. Select a step to follow the decision.
            </p>
          </div>
          <div className="conduct-step-controls" role="group" aria-label="Walkthrough steps">
            {walkthrough.map((step, index) => (
              <button
                key={step.label}
                type="button"
                aria-pressed={selectedStep === index}
                aria-controls="conduct-step-detail"
                onClick={() => setSelectedStep(index)}
              >
                <span>0{index + 1}</span>
                {step.label}
              </button>
            ))}
          </div>
          <div
            id="conduct-step-detail"
            className={`conduct-step-detail ${selectedStep === 4 ? 'conduct-step-blocked' : ''}`}
            aria-live="polite"
            aria-atomic="true"
          >
            <div className="conduct-step-state">
              <span className="conduct-step-icon">
                <current.Icon size={31} strokeWidth={1.4} aria-hidden="true" />
              </span>
              <span className="conduct-eyebrow">
                {current.version} / {current.actor}
              </span>
              <strong>{current.outcome}</strong>
              <p>{current.state}</p>
              <span className="conduct-step-counter">
                STEP {selectedStep + 1} OF {walkthrough.length}
              </span>
            </div>
            <div className="conduct-step-explanation">
              <h3>{current.title}</h3>
              <p>{current.body}</p>
              <div className="conduct-step-principle">
                <Fingerprint size={17} aria-hidden="true" />
                <span>{current.principle}</span>
              </div>
            </div>
          </div>
          <div className="conduct-walkthrough-footer">
            <p>This is an explanation of recorded behavior, not a live connection to Conduct.</p>
            <a href="/labs/review">
              Try the independent public review lab <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <div className="conduct-shell">
        <section
          className="conduct-decisions-section"
          id="conduct-decisions"
          aria-labelledby="conduct-decisions-title"
        >
          <div className="conduct-section-heading">
            <span className="conduct-eyebrow">04 / ENGINEERING DECISIONS</span>
            <h2 id="conduct-decisions-title">
              The important work
              <br />
              happens at the boundaries.
            </h2>
            <p>Four decisions that shaped the system, and the complexity each one introduces.</p>
          </div>
          <div className="conduct-decisions-grid">
            {decisions.map((decision) => (
              <article className="conduct-decision" key={decision.number}>
                <div className="conduct-decision-top">
                  <decision.Icon size={24} strokeWidth={1.5} aria-hidden="true" />
                  <span>{decision.number}</span>
                </div>
                <h3>{decision.title}</h3>
                <p>{decision.decision}</p>
                <details>
                  <summary>
                    The tradeoff <ChevronDown size={16} aria-hidden="true" />
                  </summary>
                  <p>{decision.tradeoff}</p>
                </details>
              </article>
            ))}
          </div>
        </section>

        <section
          className="conduct-section conduct-verification"
          id="conduct-verification"
          aria-labelledby="conduct-verification-title"
        >
          <div className="conduct-section-intro">
            <span className="conduct-eyebrow">05 / VERIFICATION & LIMITS</span>
            <h2 id="conduct-verification-title">
              Be precise about
              <br />
              what the evidence says.
            </h2>
            <p className="conduct-verification-date">
              Walkthrough record
              <br />
              <strong>26 November 2026</strong>
            </p>
          </div>
          <div className="conduct-verification-items">
            <div className="conduct-verification-item">
              <Check size={19} aria-hidden="true" />
              <div>
                <h3>Demonstrated in a synthetic hosted flow</h3>
                <p>
                  An agent-led, two-account walkthrough requested a revision of version 1, accepted
                  corrected version 2, and left closure blocked pending the custodian requirement.
                </p>
              </div>
            </div>
            <div className="conduct-verification-item">
              <CircleAlert size={19} aria-hidden="true" />
              <div>
                <h3>Still needs broader acceptance work</h3>
                <p>
                  Physical-device and assistive-technology checks, plus wider first-time human
                  acceptance, remain open. A successful walkthrough is narrower evidence than
                  repeatable use by independent users.
                </p>
              </div>
            </div>
            <div className="conduct-verification-item">
              <LockKeyhole size={19} aria-hidden="true" />
              <div>
                <h3>A public explanation of private software</h3>
                <p>
                  This case study uses sanitized descriptions. It does not publish private source
                  code, customer data or internal system links, and makes no claim about production
                  scale, user numbers or revenue.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="conduct-next" aria-labelledby="conduct-next-title">
          <div>
            <span className="conduct-eyebrow">CONTINUE THE REVIEW</span>
            <h2 id="conduct-next-title">
              See the principle.
              <br />
              Then inspect the implementation.
            </h2>
            <p>
              The public review lab is an independently built demonstration of review and approval
              boundaries. The engineering portfolio collects the inspectable public work.
            </p>
          </div>
          <div className="conduct-next-links">
            <a className="conduct-primary-link" href="/labs/review">
              Open the review lab <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="conduct-secondary-link" href="/engineering">
              Explore the engineering portfolio <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        </section>
      </div>
    </article>
  );
}
