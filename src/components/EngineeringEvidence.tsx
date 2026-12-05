import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Braces,
  Check,
  Code2,
  Database,
  FileCheck2,
  FlaskConical,
  Layers3,
  Monitor,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import './engineering.css';

const sourceRoot = 'https://github.com/ntvrli-app/resume-portfolio/blob/feat/engineering-portfolio';
const categories = [
  'Product / UI',
  'Systems / Data',
  'AI / Evaluation',
  'Quality / Delivery',
] as const;
type Category = (typeof categories)[number];
type Reference = { label: 'Source' | 'Tests' | 'Notes'; path: string };
type Evidence = {
  id: string;
  category: Category;
  title: string;
  summary: string;
  task: string;
  action: string;
  href: string;
  kind: string;
  boundary: string;
  references: Reference[];
};

const evidence: Evidence[] = [
  {
    id: '01',
    category: 'Product / UI',
    title: 'Interfaces with deliberate state.',
    summary: 'React and TypeScript connect navigation, disclosure controls and route-aware focus.',
    task: 'Switch an engineering principle, open a project decision, then navigate with the keyboard.',
    action: 'Explore the portfolio',
    href: '/',
    kind: 'Interactive interface',
    boundary: 'A focused client-rendered application; no claim of a general design system.',
    references: [
      { label: 'Source', path: 'src/App.tsx' },
      { label: 'Tests', path: 'tests/e2e/polish.spec.ts' },
      { label: 'Notes', path: 'docs/architecture.md' },
    ],
  },
  {
    id: '02',
    category: 'Product / UI',
    title: 'Evidence you can actually review.',
    summary: 'Filters, source highlighting and return navigation make a dense workflow manageable.',
    task: 'Analyze “Conflicting totals”, filter conflicts, follow a citation and return to the fields.',
    action: 'Review a document',
    href: '/labs/documents',
    kind: 'Browser-local workflow',
    boundary:
      'Keyboard and automated accessibility checks cover specific flows, not every user or browser.',
    references: [
      { label: 'Source', path: 'src/components/DocumentLab.tsx' },
      { label: 'Tests', path: 'tests/e2e/polish.spec.ts' },
      { label: 'Notes', path: 'docs/verification.md' },
    ],
  },
  {
    id: '03',
    category: 'Systems / Data',
    title: 'Structured facts, preserved sources.',
    summary:
      'Typed parsing separates input, classification, field extraction and exact source spans.',
    task: 'Compare an invoice and a lease. Inspect a missing field, then ask an unsupported question.',
    action: 'Inspect the document pipeline',
    href: '/labs/documents',
    kind: 'Deterministic data pipeline',
    boundary:
      'Label-based rules and CSV parsing. No OCR, arbitrary document understanding or semantic search.',
    references: [
      { label: 'Source', path: 'src/lib/documents/index.ts' },
      { label: 'Tests', path: 'tests/documents.test.ts' },
      { label: 'Notes', path: 'docs/architecture.md' },
    ],
  },
  {
    id: '04',
    category: 'Systems / Data',
    title: 'Workflow rules owned by the server.',
    summary:
      'A Worker and SQLite Durable Object enforce roles, revisions and repeat-safe commands.',
    task: 'Submit as producer, request changes as reviewer, then resubmit and inspect the version history.',
    action: 'Try the review workflow',
    href: '/labs/review',
    kind: 'Server-backed demonstration',
    boundary:
      'Temporary synthetic sessions. One visitor holds both demo role capabilities; this is not identity authentication.',
    references: [
      { label: 'Source', path: 'worker/review-session.ts' },
      { label: 'Tests', path: 'tests/review/workflow.test.ts' },
      { label: 'Notes', path: 'docs/review-workflow.md' },
    ],
  },
  {
    id: '05',
    category: 'AI / Evaluation',
    title: 'Evaluate behavior, retain the failure.',
    summary:
      'A typed harness separates agent proposals, policy controls, assertions and execution traces.',
    task: 'Compare both configurations, then inspect the real-quote/wrong-conclusion case that still fails.',
    action: 'Run the reliability lab',
    href: '/labs/reliability',
    kind: 'Synthetic fixture replay',
    boundary:
      'These are scripted proposals with real validation. Fixture pass counts are not model accuracy.',
    references: [
      { label: 'Source', path: 'src/lib/reliability/engine.ts' },
      { label: 'Tests', path: 'tests/reliability.test.ts' },
      { label: 'Notes', path: 'docs/evaluation.md' },
    ],
  },
  {
    id: '06',
    category: 'AI / Evaluation',
    title: 'A bounded provider integration.',
    summary:
      'The optional CLI adapter validates structured output and records errors, cancellation and usage.',
    task: 'Inspect mocked provider tests for incomplete responses, output limits and secret-safe failures.',
    action: 'Read the live-run protocol',
    href: `${sourceRoot}/docs/evaluation.md#live-evaluation`,
    kind: 'CLI adapter + mocked tests',
    boundary:
      'Live calls require explicit setup and may cost money. No live-model performance result is claimed.',
    references: [
      { label: 'Source', path: 'src/lib/reliability/openai.ts' },
      { label: 'Tests', path: 'tests/reliability.test.ts' },
      { label: 'Notes', path: 'docs/evaluation.md' },
    ],
  },
  {
    id: '07',
    category: 'Quality / Delivery',
    title: 'Checks that exercise the experience.',
    summary:
      'Playwright tests run desktop and mobile flows; axe checks selected accessibility states.',
    task: 'Upload a text-based PDF, follow its total to the source, then try a scanned PDF error case.',
    action: 'Exercise the document flow',
    href: '/labs/documents',
    kind: 'Browser tests + CI configuration',
    boundary:
      'Checks are reproducible evidence about tested cases, not a guarantee for all documents or browsers.',
    references: [
      { label: 'Source', path: '.github/workflows/ci.yml' },
      { label: 'Tests', path: 'tests/e2e/document-pdf.spec.ts' },
      { label: 'Notes', path: 'docs/verification.md' },
    ],
  },
  {
    id: '08',
    category: 'Quality / Delivery',
    title: 'Clear runtime boundaries.',
    summary:
      'Lazy-loaded labs and PDF parsing keep optional work separate; response headers restrict the browser surface.',
    task: 'Open a lab directly, reload it, and inspect the browser network and response headers.',
    action: 'Open a direct lab route',
    href: '/labs/documents',
    kind: 'Deployed application behavior',
    boundary:
      'Browser-local documents and server-backed review sessions have separate data paths. Headers are one control, not a security audit.',
    references: [
      { label: 'Source', path: 'public/_headers' },
      { label: 'Tests', path: 'tests/e2e/portfolio.spec.ts' },
      { label: 'Notes', path: 'docs/deployment.md' },
    ],
  },
];

const categoryIcons = {
  'Product / UI': Monitor,
  'Systems / Data': Database,
  'AI / Evaluation': FlaskConical,
  'Quality / Delivery': ShieldCheck,
};

export default function EngineeringEvidence() {
  const [filter, setFilter] = useState<Category | 'All evidence'>('All evidence');
  const visible =
    filter === 'All evidence' ? evidence : evidence.filter((item) => item.category === filter);

  return (
    <section className="engineering-page section-shell" aria-labelledby="engineering-title">
      <a className="eng-back" href="/">
        <ArrowRight size={14} aria-hidden="true" /> Back to the portfolio
      </a>
      <header className="eng-intro">
        <div>
          <span className="eyebrow">
            <Braces size={15} aria-hidden="true" /> ENGINEERING / EVIDENCE INDEX
          </span>
          <h1 id="engineering-title">
            Skills, with something
            <br />
            to <span>inspect.</span>
          </h1>
          <p>
            Start with the work you care about. Try the behavior, read the implementation, and see
            how it is checked.
          </p>
        </div>
        <aside className="eng-reading-guide" aria-label="How to review the evidence">
          <span className="eng-caption">A SHORT PATH INTO THE WORK</span>
          <ol>
            <li>
              <span>01</span>
              <div>
                <strong>Try it.</strong>
                <p>A specific task you can observe.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Trace it.</strong>
                <p>The source behind the behavior.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>Challenge it.</strong>
                <p>Tests, tradeoffs and explicit limits.</p>
              </div>
            </li>
          </ol>
        </aside>
      </header>

      <div className="eng-filter-bar">
        <div className="eng-filters" role="group" aria-label="Filter engineering evidence">
          <button
            type="button"
            aria-pressed={filter === 'All evidence'}
            onClick={() => setFilter('All evidence')}
          >
            <Layers3 size={15} aria-hidden="true" /> All evidence <span>{evidence.length}</span>
          </button>
          {categories.map((category) => {
            const Icon = categoryIcons[category];
            return (
              <button
                key={category}
                type="button"
                aria-pressed={filter === category}
                onClick={() => setFilter(category)}
              >
                <Icon size={15} aria-hidden="true" />
                {category}
              </button>
            );
          })}
        </div>
        <p className="eng-result-count" role="status" aria-live="polite" aria-atomic="true">
          {visible.length} evidence paths <span> / {filter}</span>
        </p>
      </div>

      <div className="eng-evidence-grid">
        {visible.map((item) => (
          <article
            className="eng-evidence-card"
            key={item.id}
            aria-labelledby={`evidence-${item.id}`}
          >
            <div className="eng-card-top">
              <span>{item.category}</span>
              <span>{item.id}</span>
            </div>
            <h2 id={`evidence-${item.id}`}>{item.title}</h2>
            <p className="eng-card-summary">{item.summary}</p>
            <div className="eng-observable">
              <span className="eng-caption">
                <FileCheck2 size={14} aria-hidden="true" /> WHAT TO TRY
              </span>
              <p>{item.task}</p>
            </div>
            <a
              className="eng-demo-link"
              href={item.href}
              {...(item.href.startsWith('https:') ? { target: '_blank', rel: 'noreferrer' } : {})}
            >
              {item.action}
              {item.href.startsWith('https:') ? (
                <ArrowUpRight size={17} aria-hidden="true" />
              ) : (
                <ArrowRight size={17} aria-hidden="true" />
              )}
            </a>
            <div className="eng-references" aria-label={`Evidence for ${item.title}`}>
              {item.references.map((reference) => (
                <a
                  key={`${reference.label}-${reference.path}`}
                  href={`${sourceRoot}/${reference.path}`}
                  target="_blank"
                  rel="noreferrer"
                  title={reference.path}
                >
                  <span>
                    {reference.label === 'Source' ? (
                      <Code2 size={14} aria-hidden="true" />
                    ) : reference.label === 'Tests' ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <BookOpen size={14} aria-hidden="true" />
                    )}
                    {reference.label}
                  </span>
                  <code>{reference.path}</code>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              ))}
            </div>
            <details className="eng-boundary">
              <summary>
                {item.kind}
                <span>Scope & limits</span>
              </summary>
              <p>{item.boundary}</p>
            </details>
          </article>
        ))}
      </div>

      <aside className="eng-case-study">
        <div className="eng-case-icon">
          <Layers3 size={25} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <div>
          <span className="eng-caption">A DIFFERENT KIND OF EVIDENCE / CASE STUDY</span>
          <h2>For the bigger product picture.</h2>
          <p>
            Conduct explains product decisions and system design in a commercial context. Its
            private implementation is described in the case study; it is not part of this public
            source.
          </p>
        </div>
        <a href="/conduct">
          Explore Conduct <ArrowRight size={17} aria-hidden="true" />
        </a>
      </aside>
      <div className="eng-reproduce">
        <Terminal size={18} aria-hidden="true" />
        <p>Prefer to start in the repository?</p>
        <a href={`${sourceRoot}/docs/skills-evidence.md`} target="_blank" rel="noreferrer">
          Open the full evidence map <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
