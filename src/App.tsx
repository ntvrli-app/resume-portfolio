import { Suspense, lazy, useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import {
  ArrowUpRight,
  ArrowRight,
  CodeXml,
  Check,
  ShieldCheck,
  FileSearch,
  Code2,
  Terminal,
  Fingerprint,
  MoveUpRight,
  Menu,
  X,
  Globe2,
  Layers3,
  CircleDot,
} from 'lucide-react';
const ReliabilityLab = lazy(() => import('./components/ReliabilityLab'));
const DocumentLab = lazy(() => import('./components/DocumentLab'));
const repo = 'https://github.com/ntvrli-app/resume-portfolio';
const sourceUrl = `${repo}/tree/feat/engineering-portfolio`;
function Link({
  to,
  children,
  className = '',
  ...props
}: {
  to: string;
  children: ReactNode;
  className?: string;
  'aria-label'?: string;
}) {
  function go(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    if (to.startsWith('/')) {
      event.preventDefault();
      history.pushState({}, '', to);
      window.dispatchEvent(new PopStateEvent('popstate'));
      if (!to.includes('#')) window.scrollTo({ top: 0, behavior: 'instant' });
      else
        setTimeout(
          () =>
            document.querySelector(to.slice(to.indexOf('#')))?.scrollIntoView({
              behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'instant'
                : 'smooth',
            }),
          30,
        );
    }
  }
  return (
    <a href={to} onClick={go} className={className} {...props}>
      {children}
    </a>
  );
}
function SystemVisual() {
  return (
    <div
      className="system-visual"
      role="img"
      aria-label="Illustration: an agent proposal passes through validation, evidence, and permission checks before producing a result"
    >
      <div className="visual-top">
        <span>
          <span className="status-dot" /> SYSTEM DESIGN / 001
        </span>
        <Fingerprint size={19} />
      </div>
      <div className="visual-grid" aria-hidden="true">
        <div className="orbit orbit-one" />
        <div className="orbit orbit-two" />
        <div className="orbit orbit-three" />
        <div className="signal signal-one" />
        <div className="signal signal-two" />
        <div className="node node-input">
          <span className="node-icon">
            <Terminal size={19} />
          </span>
          <div>
            <small>INPUT</small>
            <strong>Agent proposal</strong>
          </div>
        </div>
        <div className="node node-core">
          <div className="core-icon">
            <ShieldCheck size={33} strokeWidth={1.5} />
          </div>
          <strong>Trust is a system.</strong>
          <span>Validate. Ground. Verify.</span>
          <div className="core-dots">
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className="node node-evidence">
          <FileSearch size={19} />
          <div>
            <small>GROUNDING</small>
            <strong>Source evidence</strong>
          </div>
          <Check size={17} />
        </div>
        <div className="node node-output">
          <span className="node-icon">
            <Check size={19} />
          </span>
          <div>
            <small>OUTPUT</small>
            <strong>Verifiable result</strong>
          </div>
        </div>
        <span className="visual-coordinate coord-one">x 24.08 / y 09.16</span>
        <span className="visual-coordinate coord-two">CONSTRAINTS → CONFIDENCE</span>
      </div>
      <div className="visual-bottom">
        <span>ENGINEERING, MADE INSPECTABLE</span>
        <span className="tiny-cross">+</span>
      </div>
    </div>
  );
}
function Home() {
  return (
    <>
      <section className="hero section-shell">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="status-dot" /> TAAHIR BHAMJEE{' '}
            <span className="eyebrow-divider">/</span> AI & PRODUCT ENGINEER
          </div>
          <h1>
            Building systems
            <br />
            you can <em>trust.</em>
          </h1>
          <p className="hero-description">
            I turn complex workflows into useful software.
            <br className="desktop-break" /> With evidence behind the answers, and intention
            <br className="desktop-break" /> behind the experience.
          </p>
          <div className="hero-actions">
            <a href="#work" className="button button-dark">
              Explore the work <ArrowRight size={17} />
            </a>
            <a href={sourceUrl} target="_blank" rel="noreferrer" className="text-link">
              <CodeXml size={17} /> View source <ArrowUpRight size={15} />
            </a>
          </div>
          <div className="hero-location">
            <Globe2 size={14} /> Johannesburg, South Africa <span>·</span> Building independently
          </div>
        </div>
        <SystemVisual />
      </section>
      <div className="principles-strip section-shell">
        <span className="strip-label">THE WAY I BUILD</span>
        <span>
          <CircleDot size={15} /> Evidence before confidence
        </span>
        <span>
          <Code2 size={16} /> Open, inspectable code
        </span>
        <span>
          <Layers3 size={16} /> Product thinking, end to end
        </span>
      </div>
      <section id="work" className="work-section section-shell">
        <div className="section-heading">
          <div>
            <span className="eyebrow">01 / SELECTED ENGINEERING</span>
            <h2>Less telling. More showing.</h2>
          </div>
          <p>
            Two working labs. Real decisions.
            <br />
            Every result has a trail you can follow.
          </p>
        </div>
        <div className="project-grid">
          <Link to="/labs/reliability" className="project-card reliability-card">
            <div className="project-art reliability-art" aria-hidden="true">
              <div className="art-caption">
                <span>AGENT EVALUATION</span>
                <span>REPLAY WORKSPACE</span>
              </div>
              <div className="mini-terminal">
                <div className="terminal-head">
                  <span />
                  <span />
                  <span />
                  <code>reliability / policy checks</code>
                </div>
                <div className="terminal-code">
                  <p>
                    <span className="code-dim">01</span>
                    <span className="code-green">check</span> tool_arguments <Check size={14} />
                  </p>
                  <p>
                    <span className="code-dim">02</span>
                    <span className="code-green">check</span> source_evidence <Check size={14} />
                  </p>
                  <p>
                    <span className="code-dim">03</span>
                    <span className="code-green">check</span> action_permission <Check size={14} />
                  </p>
                  <div className="terminal-command">
                    <span>→</span> inspect what happens when they fail
                    <span className="cursor" />
                  </div>
                </div>
              </div>
            </div>
            <div className="project-body">
              <div className="project-title">
                <h3>AI Agent Reliability Lab</h3>
                <span className="round-arrow">
                  <ArrowUpRight size={20} />
                </span>
              </div>
              <p>
                What happens when an agent gets it wrong? Run failure scenarios, compare guardrails,
                and inspect every decision.
              </p>
              <div className="tags">
                <span>Evaluation harness</span>
                <span>Typed policies</span>
                <span>Execution traces</span>
              </div>
              <div className="project-bottom">
                <span>
                  <span className="status-dot" /> INTERACTIVE LAB
                </span>
                <span>
                  Explore the lab <ArrowRight size={15} />
                </span>
              </div>
            </div>
          </Link>
          <Link to="/labs/documents" className="project-card document-card">
            <div className="project-art document-art" aria-hidden="true">
              <div className="art-caption">
                <span>DOCUMENT INTELLIGENCE</span>
                <span>EVIDENCE WORKSPACE</span>
              </div>
              <div className="document-stack">
                <div className="paper paper-back" />
                <div className="paper">
                  <div className="paper-top">
                    <span>SAMPLE INVOICE</span>
                    <FileSearch size={19} />
                  </div>
                  <div className="paper-line long" />
                  <div className="paper-line medium" />
                  <div className="paper-highlight">
                    Total due <strong>ZAR 12,500.00</strong>
                  </div>
                  <div className="paper-line short" />
                  <div className="paper-line medium" />
                </div>
                <div className="evidence-chip">
                  <span className="evidence-check">
                    <Check size={15} />
                  </span>
                  <div>
                    <strong>Grounded in the source</strong>
                    <small>Exact quote · traceable location</small>
                  </div>
                </div>
              </div>
            </div>
            <div className="project-body">
              <div className="project-title">
                <h3>Document Intelligence Engine</h3>
                <span className="round-arrow">
                  <ArrowUpRight size={20} />
                </span>
              </div>
              <p>
                Turn unstructured documents into traceable facts. Inspect sources, surface
                conflicts, and know when to abstain.
              </p>
              <div className="tags">
                <span>Local processing</span>
                <span>Source citations</span>
                <span>Human review</span>
              </div>
              <div className="project-bottom">
                <span>
                  <span className="status-dot" /> INTERACTIVE LAB
                </span>
                <span>
                  Explore the lab <ArrowRight size={15} />
                </span>
              </div>
            </div>
          </Link>
        </div>
        <div className="work-note">
          <ShieldCheck size={17} />
          <p>
            Try both labs without an account. Public demos use local rules and synthetic fixtures;
            live model evaluation is an optional CLI workflow.
          </p>
        </div>
      </section>
      <section id="approach" className="approach-section">
        <div className="section-shell approach-inner">
          <div className="approach-intro">
            <span className="eyebrow">02 / ENGINEERING APPROACH</span>
            <h2>
              A good answer is
              <br />
              only the beginning.
            </h2>
            <p>
              Useful AI needs a system around it: clear boundaries, useful evidence, and a way to
              understand what went wrong.
            </p>
            <a
              href={`${repo}/tree/feat/engineering-portfolio/docs`}
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              Read the engineering notes <ArrowUpRight size={17} />
            </a>
          </div>
          <div className="approach-items">
            {[
              {
                n: '01',
                title: 'Make the failure visible.',
                text: 'Test missing evidence, malformed responses, and unsafe tool requests. Keep the trace, not just a score.',
              },
              {
                n: '02',
                title: 'Keep a human in control.',
                text: 'Expose uncertainty and conflicting facts. Put a clear permission boundary in front of consequential actions.',
              },
              {
                n: '03',
                title: 'Build the whole experience.',
                text: 'Connect the underlying logic to an interface someone can actually use, with accessible states and reproducible checks.',
              },
            ].map((i) => (
              <div className="approach-item" key={i.n}>
                <span>{i.n}</span>
                <div>
                  <h3>{i.title}</h3>
                  <p>{i.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section id="about" className="about-section section-shell">
        <div className="about-label">
          <span className="eyebrow">03 / THE PERSON BEHIND THE CODE</span>
          <div className="monogram" aria-hidden="true">
            tb<span>.</span>
          </div>
          <span className="mono-caption">INDEPENDENT MIND. HANDS-ON BUILDER.</span>
        </div>
        <div className="about-copy">
          <h2>
            Product-minded.
            <br />
            Engineering-led.
          </h2>
          <p>
            I’m Taahir, an independent developer and founder of{' '}
            <a href="https://ntvrli.com" target="_blank" rel="noreferrer">
              NTVRLI
            </a>
            . My work spans business software, document workflows, and carefully crafted web
            experiences.
          </p>
          <p>
            I’m interested in the space between AI capability and everyday usefulness: making
            systems easier to understand, evaluate, and trust. These open-source labs make that
            approach inspectable.
          </p>
          <div className="skill-row">
            <span>TypeScript</span>
            <span>React</span>
            <span>Cloudflare Workers</span>
            <span>PostgreSQL</span>
            <span>AI evaluation</span>
          </div>
          <div className="about-links">
            <a
              href="https://github.com/ntvrli-app"
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              Find me on GitHub <ArrowUpRight size={16} />
            </a>
            <a href="https://ntvrli.com" target="_blank" rel="noreferrer" className="text-link">
              Visit NTVRLI <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </section>
      <section className="contact-section section-shell">
        <div>
          <span className="eyebrow">LET’S BUILD SOMETHING USEFUL</span>
          <h2>
            Good work starts
            <br />
            with a conversation.
          </h2>
        </div>
        <a
          href="https://ntvrli.com"
          target="_blank"
          rel="noreferrer"
          className="contact-arrow"
          aria-label="Connect with Taahir at NTVRLI"
        >
          <MoveUpRight size={40} strokeWidth={1.4} />
        </a>
      </section>
    </>
  );
}
export default function App() {
  const [path, setPath] = useState(location.pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const onPop = () => {
      setPath(location.pathname);
      setMenuOpen(false);
      if (!location.hash)
        setTimeout(() => document.getElementById('main')?.focus({ preventScroll: true }), 40);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    document.title =
      path === '/labs/reliability'
        ? 'AI Agent Reliability Lab — Taahir Bhamjee'
        : path === '/labs/documents'
          ? 'Document Intelligence Engine — Taahir Bhamjee'
          : 'Taahir Bhamjee — AI & Product Engineer';
  }, [path]);
  const isLab = path.startsWith('/labs/');
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner section-shell">
          <Link to="/" className="wordmark" aria-label="Taahir Bhamjee home">
            taahir<span>.</span>
            <small>ENGINEER & BUILDER</small>
          </Link>
          <nav aria-label="Main navigation" className={menuOpen ? 'main-nav is-open' : 'main-nav'}>
            <Link to="/#work" className={isLab ? 'nav-active' : ''}>
              The work
            </Link>
            <Link to="/#approach">Approach</Link>
            <Link to="/#about">About me</Link>
            <a href={sourceUrl} target="_blank" rel="noreferrer" className="nav-github">
              GitHub <ArrowUpRight size={15} />
            </a>
          </nav>
          <button
            className="mobile-menu"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {path === '/' ? (
          <Home />
        ) : path === '/labs/reliability' || path === '/labs/documents' ? (
          <div className="lab-page section-shell">
            <div className="lab-breadcrumb">
              <Link to="/">Portfolio</Link>
              <span>/</span>
              <span>
                {path.endsWith('reliability') ? 'Agent reliability' : 'Document intelligence'}
              </span>
              <Link
                to={path.endsWith('reliability') ? '/labs/documents' : '/labs/reliability'}
                className="other-lab"
              >
                Try the other lab <ArrowRight size={14} />
              </Link>
            </div>
            <Suspense
              fallback={
                <div className="loading-panel" role="status">
                  Loading workspace…
                </div>
              }
            >
              {path.endsWith('reliability') ? <ReliabilityLab /> : <DocumentLab />}
            </Suspense>
            <div className="lab-source-note">
              <Code2 size={18} />
              <p>Inspect the implementation, reproduce the results, or make it your own.</p>
              <a href={sourceUrl} target="_blank" rel="noreferrer">
                View source <ArrowUpRight size={15} />
              </a>
            </div>
          </div>
        ) : (
          <div className="not-found section-shell">
            <span className="eyebrow">404 / PAGE NOT FOUND</span>
            <h1>Nothing to inspect here.</h1>
            <Link to="/" className="button button-dark">
              Back to the portfolio <ArrowRight size={17} />
            </Link>
          </div>
        )}
      </main>
      <footer className="site-footer section-shell">
        <Link to="/" className="footer-brand">
          taahir<span>.</span>
        </Link>
        <span>Thoughtfully built. Open to inspection.</span>
        <a href={sourceUrl} target="_blank" rel="noreferrer">
          Source on GitHub <ArrowUpRight size={15} />
        </a>
        <small>© {new Date().getFullYear()} Taahir Bhamjee</small>
      </footer>
    </>
  );
}
