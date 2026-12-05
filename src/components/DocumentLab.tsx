import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  ChevronRight,
  CircleAlert,
  FileSearch,
  FileText,
  Fingerprint,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
  ScanText,
  Search,
  Upload,
  X,
} from 'lucide-react';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  analyzeDocument,
  askDocument,
  documentSamples,
  MAX_DOCUMENT_CHARS,
} from '../lib/documents';
import './document.css';

type Analysis = ReturnType<typeof analyzeDocument>;
type Answer = ReturnType<typeof askDocument>;
type Citation = Analysis['fields'][number]['evidence'][number];
type FieldFilter = 'all' | Analysis['fields'][number]['status'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

async function readPdf(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const loading = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await loading.promise;
    if (pdf.numPages > 30)
      throw new Error('This demo accepts PDFs with up to 30 pages. Try a shorter document.');
    const pages: string[] = [];
    for (let index = 1; index <= pdf.numPages; index += 1) {
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = '';
      let previousY: number | undefined;
      for (const item of content.items) {
        if (!('str' in item)) continue;
        const y = item.transform[5] as number;
        if (previousY !== undefined && Math.abs(y - previousY) > 3 && currentLine.trim()) {
          lines.push(currentLine.trim());
          currentLine = '';
        }
        currentLine += `${currentLine && !currentLine.endsWith(' ') ? ' ' : ''}${item.str}`;
        previousY = y;
        if (item.hasEOL) {
          lines.push(currentLine.trim());
          currentLine = '';
          previousY = undefined;
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      pages.push(lines.join('\n'));
      if (pages.join('\n\n').length > MAX_DOCUMENT_CHARS)
        throw new Error('This PDF contains too much text for the demo. Try a shorter document.');
      page.cleanup();
    }
    const text = pages.join('\n\n').trim();
    if (!text)
      throw new Error(
        'No selectable text was found. Scanned PDFs need OCR, which this local demo does not provide. Try a text-based PDF or paste its text.',
      );
    return text;
  } finally {
    await loading.destroy();
  }
}

function downloadReport(report: Analysis) {
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `document-analysis-${report.id}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function DocumentLab() {
  const firstSample = documentSamples[0];
  const [sampleId, setSampleId] = useState(firstSample?.id ?? '');
  const [source, setSource] = useState(firstSample?.text ?? '');
  const [filename, setFilename] = useState(firstSample?.filename ?? 'document.txt');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analyzedSource, setAnalyzedSource] = useState('');
  const [analyzedFilename, setAnalyzedFilename] = useState('');
  const [busy, setBusy] = useState<'reading' | 'analyzing' | null>(null);
  const [error, setError] = useState('');
  const [sourceView, setSourceView] = useState<'edit' | 'evidence'>('edit');
  const [highlight, setHighlight] = useState<Citation | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [fieldFilter, setFieldFilter] = useState<FieldFilter>('all');
  const inputRef = useRef<HTMLInputElement>(null);
  const evidenceRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const fileRequest = useRef(0);
  const stale = !!analysis && (source !== analyzedSource || filename !== analyzedFilename);
  const currentSample = documentSamples.find((sample) => sample.id === sampleId);
  const supported = analysis?.fields.filter((field) => field.status === 'supported').length ?? 0;
  const conflicts = analysis?.fields.filter((field) => field.status === 'conflict').length ?? 0;
  const missing = analysis?.fields.filter((field) => field.status === 'missing').length ?? 0;
  const visibleFields =
    analysis?.fields.filter((field) => fieldFilter === 'all' || field.status === fieldFilter) ?? [];
  const isSelectedCitation = (citation: Citation) =>
    !stale &&
    highlight?.startOffset === citation.startOffset &&
    highlight?.endOffset === citation.endOffset;

  useEffect(() => {
    if (sourceView !== 'evidence' || !highlight) return;
    evidenceRef.current?.focus({ preventScroll: true });
    const line = evidenceRef.current?.querySelector(`[data-line="${highlight.startLine}"]`);
    line?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
  }, [highlight, sourceView]);

  useEffect(() => {
    if (!analysis) return;
    resultsRef.current?.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 760px)').matches)
      resultsRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, [analysis]);

  function chooseSample(id: string) {
    const sample = documentSamples.find((item) => item.id === id);
    if (!sample) return;
    fileRequest.current += 1;
    setSampleId(id);
    setSource(sample.text);
    setFilename(sample.filename);
    setError('');
    setBusy(null);
    setSourceView('edit');
    setHighlight(null);
    setAnswer(null);
    setQuestion('');
    setFieldFilter('all');
    setAnalysis(null);
  }

  async function uploadFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const requestId = ++fileRequest.current;
    setError('');
    if (file.size > MAX_FILE_BYTES) {
      setError('Please choose a file smaller than 5 MB.');
      return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!extension || !['txt', 'md', 'csv', 'pdf'].includes(extension)) {
      setError('Choose a TXT, Markdown, CSV, or text-based PDF file.');
      return;
    }
    setBusy('reading');
    try {
      const text = extension === 'pdf' ? await readPdf(file) : await file.text();
      if (requestId !== fileRequest.current) return;
      if (text.length > MAX_DOCUMENT_CHARS)
        throw new Error(
          `This file exceeds the ${MAX_DOCUMENT_CHARS.toLocaleString()} character limit.`,
        );
      if (!text.trim())
        throw new Error('The file is empty. Choose another file or paste some text.');
      if (text.includes('\u0000'))
        throw new Error(
          'The file appears to contain binary data. Use a UTF-8 text document or a text-based PDF.',
        );
      setSource(text);
      setFilename(file.name);
      setSampleId('');
      setAnalysis(null);
      setAnswer(null);
      setQuestion('');
      setFieldFilter('all');
      setHighlight(null);
      setSourceView('edit');
    } catch (cause) {
      if (requestId === fileRequest.current)
        setError(
          cause instanceof Error
            ? cause.message
            : 'This file could not be read. Try pasting its text instead.',
        );
    } finally {
      if (requestId === fileRequest.current) setBusy(null);
    }
  }

  function analyze() {
    setError('');
    setAnswer(null);
    setBusy('analyzing');
    const text = source;
    const name = filename;
    window.setTimeout(() => {
      try {
        const result = analyzeDocument(text, name);
        setAnalysis(result);
        setAnalyzedSource(text);
        setAnalyzedFilename(name);
        setHighlight(null);
        setFieldFilter('all');
        setSourceView('evidence');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'The document could not be analyzed.');
        setAnalysis(null);
      } finally {
        setBusy(null);
      }
    }, 0);
  }

  function showCitation(citation: Citation) {
    setHighlight({ ...citation });
    setSourceView('evidence');
  }

  function ask(event?: FormEvent, preset?: string) {
    event?.preventDefault();
    const value = (preset ?? question).trim();
    if (!analysis || stale || !value) return;
    setQuestion(value);
    setAnswer(askDocument(analyzedSource, value, analyzedFilename));
  }

  const suggestions =
    analysis?.classification === 'lease'
      ? ['Who is the tenant?', 'What is the rent?', 'What is the property?']
      : ['What is the total?', 'When is the payment due?', 'Who is the supplier?'];

  return (
    <section className="doc-lab" aria-labelledby="document-lab-title">
      <div className="doc-page-heading">
        <div>
          <p className="doc-eyebrow">
            <span /> EXPERIMENT 02 / DOCUMENT SYSTEMS
          </p>
          <h1 id="document-lab-title">
            Every fact needs
            <br />
            <span>a source.</span>
          </h1>
          <p className="doc-lead">
            Turn a document into structured facts. Follow the evidence, spot conflicts, and see
            where the engine stops short.
          </p>
        </div>
        <div className="doc-method-note">
          <LockKeyhole size={17} aria-hidden="true" />
          <div>
            <strong>Your document stays here.</strong>
            <span>Local, rule-based extraction. No model calls or uploads to a server.</span>
          </div>
        </div>
      </div>

      <div className="doc-workspace">
        <div className="doc-input-panel">
          <div className="doc-panel-heading">
            <div>
              <span className="doc-step">01</span>
              <h2>Source document</h2>
            </div>
            <span className="doc-mono">INPUT</span>
          </div>
          <div className="doc-input-controls">
            <div className="doc-sample-select">
              <label htmlFor="document-sample">Start with a synthetic sample</label>
              <select
                id="document-sample"
                value={sampleId}
                disabled={!!busy}
                onChange={(event) => chooseSample(event.target.value)}
              >
                <option value="" disabled>
                  Custom document
                </option>
                {documentSamples.map((sample) => (
                  <option value={sample.id} key={sample.id}>
                    {sample.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="doc-button doc-button-secondary doc-upload-button"
              disabled={!!busy}
              onClick={() => inputRef.current?.click()}
            >
              <Upload size={16} aria-hidden="true" />
              Open file
            </button>
            <input
              className="doc-hidden-input"
              ref={inputRef}
              type="file"
              accept=".txt,.md,.csv,.pdf"
              aria-label="Open document file"
              onChange={uploadFile}
              tabIndex={-1}
            />
          </div>
          <p className="doc-sample-description">
            {currentSample?.description ??
              'TXT, Markdown, CSV, or text-based PDF · up to 5 MB / 30 PDF pages.'}
          </p>

          <div className="doc-editor-bar">
            <span className="doc-filename">
              <FileText size={14} aria-hidden="true" />
              {filename}
            </span>
            <div className="doc-segmented" aria-label="Source view">
              <button
                type="button"
                aria-pressed={sourceView === 'edit'}
                onClick={() => setSourceView('edit')}
              >
                Edit text
              </button>
              <button
                type="button"
                aria-pressed={sourceView === 'evidence'}
                onClick={() => setSourceView('evidence')}
              >
                Line view
              </button>
            </div>
          </div>
          {highlight && !stale && sourceView === 'evidence' && (
            <div className="doc-citation-context">
              <div>
                <span className="doc-mono">
                  SELECTED EVIDENCE /{' '}
                  {highlight.startLine === highlight.endLine
                    ? `LINE ${highlight.startLine}`
                    : `LINES ${highlight.startLine}–${highlight.endLine}`}
                </span>
                <p>{highlight.quote}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resultsRef.current?.focus({ preventScroll: true });
                  resultsRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
                }}
              >
                Back to fields <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
          )}
          {sourceView === 'edit' ? (
            <textarea
              className="doc-editor"
              aria-label="Document text"
              value={source}
              spellCheck={false}
              disabled={!!busy}
              onChange={(event) => {
                setSource(event.target.value);
                setSampleId('');
                setError('');
                setHighlight(null);
                setAnswer(null);
              }}
              placeholder="Paste an invoice, lease, or CSV document here…"
            />
          ) : (
            <div
              className="doc-source-lines"
              ref={evidenceRef}
              tabIndex={0}
              role="region"
              aria-label="Document source with line numbers"
              aria-description={
                highlight && !stale ? `Selected evidence: ${highlight.quote}` : undefined
              }
            >
              {source.split(/\r\n|\r|\n/).map((line, index) => (
                <div
                  data-line={index + 1}
                  key={index}
                  className={`doc-source-line ${highlight && !stale && index + 1 >= highlight.startLine && index + 1 <= highlight.endLine ? 'doc-source-highlight' : ''}`}
                >
                  <span aria-hidden="true">{index + 1}</span>
                  <code>{line || ' '}</code>
                </div>
              ))}
            </div>
          )}
          <div className="doc-editor-footer">
            <span>
              {source.length.toLocaleString()} / {MAX_DOCUMENT_CHARS.toLocaleString()} characters
            </span>
            <span>UTF-8</span>
          </div>
          {error && (
            <div className="doc-error" role="alert">
              <CircleAlert size={17} aria-hidden="true" />
              <span>{error}</span>
              <button type="button" aria-label="Dismiss error" onClick={() => setError('')}>
                <X size={15} />
              </button>
            </div>
          )}
          {stale && (
            <div className="doc-stale" role="status">
              <RotateCcw size={16} aria-hidden="true" />
              <span>Source changed. Analyze again to refresh the facts and answers.</span>
            </div>
          )}
          <div className="doc-analyze-row">
            <span>
              <Fingerprint size={16} aria-hidden="true" />
              Evidence attached to every supported field
            </span>
            <button
              type="button"
              className="doc-button doc-button-primary"
              disabled={!!busy || !source.trim()}
              onClick={analyze}
            >
              {busy ? (
                <LoaderCircle className="doc-spin" size={17} aria-hidden="true" />
              ) : (
                <ScanText size={17} aria-hidden="true" />
              )}
              {busy === 'reading'
                ? 'Reading file…'
                : busy === 'analyzing'
                  ? 'Analyzing…'
                  : 'Analyze document'}
              {!busy && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div
          className={`doc-result-panel ${stale ? 'doc-results-stale' : ''}`}
          aria-busy={busy === 'analyzing'}
        >
          <div className="doc-panel-heading">
            <div>
              <span className="doc-step">02</span>
              <h2 ref={resultsRef} tabIndex={-1}>
                Extracted evidence
              </h2>
            </div>
            {analysis && (
              <button
                className="doc-icon-button"
                type="button"
                title="Download analysis as JSON"
                aria-label="Download analysis as JSON"
                disabled={stale}
                onClick={() => downloadReport(analysis)}
              >
                <ArrowDownToLine size={17} />
              </button>
            )}
          </div>
          {!analysis ? (
            <div className="doc-empty">
              <div className="doc-empty-icon">
                <FileSearch size={34} strokeWidth={1.3} aria-hidden="true" />
              </div>
              <h3>Let the document speak.</h3>
              <p>
                Analyze a sample or open your own file. Extracted fields will appear here, each
                linked to the text that supports it.
              </p>
              <div className="doc-empty-preview" aria-hidden="true">
                <div>
                  <span>Total amount</span>
                  <b>ZAR 13,800.00</b>
                  <small>
                    <Check size={11} /> Source attached
                  </small>
                </div>
                <div>
                  <span>Evidence</span>
                  <code>14 · Total: ZAR 13,800.00</code>
                </div>
                <span>ILLUSTRATIVE OUTPUT · STUDIO SAMPLE</span>
              </div>
              <div className="doc-empty-flow">
                <span>Source</span>
                <ChevronRight size={13} />
                <span>Facts</span>
                <ChevronRight size={13} />
                <span>Evidence</span>
              </div>
            </div>
          ) : (
            <>
              <div className="doc-results-summary">
                <div>
                  <span className="doc-mono">DOCUMENT TYPE</span>
                  <strong>
                    {analysis.classification === 'unknown'
                      ? 'Unrecognized'
                      : analysis.classification === 'invoice'
                        ? 'Invoice'
                        : 'Lease agreement'}
                  </strong>
                </div>
                <span className="doc-classification-badge">
                  <ScanText size={13} aria-hidden="true" />
                  Rule-based
                </span>
              </div>
              <div className="doc-review-summary" role="status">
                <span
                  className={`doc-review-icon ${conflicts > 0 ? 'doc-review-needs-attention' : ''}`}
                >
                  {conflicts > 0 ? (
                    <CircleAlert size={16} aria-hidden="true" />
                  ) : (
                    <FileSearch size={16} aria-hidden="true" />
                  )}
                </span>
                <div>
                  <strong>
                    {stale
                      ? 'Results need refreshing'
                      : conflicts > 0
                        ? 'Conflicting evidence needs a closer look.'
                        : analysis.fields.length === 0
                          ? 'No matching document schema.'
                          : 'The source is ready to inspect.'}
                  </strong>
                  <p>
                    {stale
                      ? 'Analyze the updated source before using these results.'
                      : `${supported} supported · ${missing} missing · ${conflicts} ${conflicts === 1 ? 'conflict' : 'conflicts'}. Select a status to focus your review.`}
                  </p>
                </div>
              </div>
              <div className="doc-stats" aria-label="Field status counts">
                <button
                  type="button"
                  disabled={stale}
                  aria-pressed={fieldFilter === 'supported'}
                  onClick={() => setFieldFilter(fieldFilter === 'supported' ? 'all' : 'supported')}
                >
                  <strong>{supported}</strong>
                  <span>
                    <i className="doc-dot-green" />
                    Supported
                  </span>
                </button>
                <button
                  type="button"
                  disabled={stale}
                  aria-pressed={fieldFilter === 'missing'}
                  onClick={() => setFieldFilter(fieldFilter === 'missing' ? 'all' : 'missing')}
                >
                  <strong>{missing}</strong>
                  <span>
                    <i className="doc-dot-gray" />
                    Missing
                  </span>
                </button>
                <button
                  type="button"
                  disabled={stale}
                  aria-pressed={fieldFilter === 'conflict'}
                  onClick={() => setFieldFilter(fieldFilter === 'conflict' ? 'all' : 'conflict')}
                >
                  <strong>{conflicts}</strong>
                  <span>
                    <i className="doc-dot-amber" />
                    Conflicts
                  </span>
                </button>
              </div>
              {analysis.warnings.length > 0 && (
                <div className="doc-warnings">
                  <CircleAlert size={16} aria-hidden="true" />
                  <div>
                    {analysis.warnings.map((warning, index) => (
                      <p key={index}>{warning}</p>
                    ))}
                  </div>
                </div>
              )}
              <div className="doc-fields-toolbar">
                <span role="status">
                  {fieldFilter === 'all'
                    ? `ALL FIELDS / ${analysis.fields.length}`
                    : `${fieldFilter === 'conflict' ? 'CONFLICTING' : fieldFilter.toUpperCase()} FIELDS / ${visibleFields.length}`}
                </span>
                {fieldFilter !== 'all' && (
                  <button type="button" onClick={() => setFieldFilter('all')}>
                    Show all fields <X size={12} aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="doc-fields">
                {visibleFields.map((field) => (
                  <article
                    className={`doc-field doc-field-${field.status} ${field.evidence.some(isSelectedCitation) ? 'doc-field-selected' : ''}`}
                    key={field.id}
                  >
                    <div className="doc-field-title">
                      <h3>{field.label}</h3>
                      <span>
                        {field.status === 'supported' ? (
                          <Check size={12} aria-hidden="true" />
                        ) : field.status === 'conflict' ? (
                          <CircleAlert size={12} aria-hidden="true" />
                        ) : null}
                        {field.status}
                      </span>
                    </div>
                    <p className="doc-field-value">
                      {field.value ??
                        (field.status === 'conflict'
                          ? 'Conflicting evidence'
                          : 'Not found in source')}
                    </p>
                    {field.notes.map((note, index) => (
                      <p className="doc-field-note" key={index}>
                        {note}
                      </p>
                    ))}
                    {field.evidence.length > 0 && (
                      <div className="doc-citations">
                        {field.evidence.map((citation, index) => (
                          <button
                            type="button"
                            disabled={stale}
                            key={index}
                            title={citation.quote}
                            aria-label={`Inspect ${field.label} evidence at ${citation.startLine === citation.endLine ? 'line' : 'lines'} ${citation.startLine}${citation.startLine === citation.endLine ? '' : ` to ${citation.endLine}`}`}
                            aria-pressed={isSelectedCitation(citation)}
                            onClick={() => showCitation(citation)}
                          >
                            <FileText size={11} aria-hidden="true" />
                            {citation.startLine === citation.endLine
                              ? `Line ${citation.startLine}`
                              : `Lines ${citation.startLine}–${citation.endLine}`}
                            <ArrowRight size={11} aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
                {analysis.fields.length > 0 && visibleFields.length === 0 && (
                  <div className="doc-filter-empty">
                    <Check size={19} aria-hidden="true" />
                    <p>
                      No {fieldFilter === 'conflict' ? 'conflicting' : fieldFilter} fields in this
                      document.
                    </p>
                    <button type="button" onClick={() => setFieldFilter('all')}>
                      Return to all fields <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                )}
                {analysis.fields.length === 0 && (
                  <p className="doc-no-fields">
                    No supported fields were identified. Try one of the invoice or lease samples to
                    explore the extraction schema.
                  </p>
                )}
              </div>
              <div className="doc-result-footnote">
                <Fingerprint size={13} aria-hidden="true" />
                Click a line reference to inspect its source. Missing facts stay missing.
              </div>
            </>
          )}
        </div>
      </div>

      <div className="doc-question-panel">
        <div className="doc-question-intro">
          <span className="doc-eyebrow">03 / GROUNDED RETRIEVAL</span>
          <h2>Ask what the source knows.</h2>
          <p>
            Answers use extracted fields and exact citations. Unsupported questions receive an
            explicit abstention.
          </p>
          <span className="doc-small-badge">Rule-based lookup · no language model</span>
        </div>
        <div className="doc-question-interaction">
          <form onSubmit={ask}>
            <label htmlFor="document-question" className="doc-sr-only">
              Question about the document
            </label>
            <Search size={18} aria-hidden="true" />
            <input
              id="document-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={240}
              disabled={!analysis || stale || !!busy}
              placeholder={
                analysis
                  ? 'Ask about the extracted document…'
                  : 'Analyze a document to ask a question'
              }
            />
            <button
              type="submit"
              aria-label="Ask document"
              disabled={!analysis || stale || !!busy || !question.trim()}
            >
              <ArrowRight size={19} />
            </button>
          </form>
          <div className="doc-question-suggestions">
            {suggestions.map((suggestion) => (
              <button
                type="button"
                key={suggestion}
                disabled={!analysis || stale || !!busy}
                onClick={() => ask(undefined, suggestion)}
              >
                {suggestion}
              </button>
            ))}
            <button
              type="button"
              className="doc-abstention-prompt"
              disabled={!analysis || stale || !!busy}
              onClick={() => ask(undefined, 'What happens if payment is late?')}
            >
              <CircleAlert size={11} aria-hidden="true" /> Try an unsupported question
            </button>
          </div>
          {answer && !stale && (
            <div
              className={`doc-answer ${answer.abstained ? 'doc-answer-abstained' : ''}`}
              role="status"
            >
              <span className="doc-mono">
                {answer.abstained ? 'INSUFFICIENT EVIDENCE' : 'SOURCE-SUPPORTED ANSWER'}
              </span>
              <p>{answer.answer}</p>
              {answer.citations.length > 0 && (
                <div className="doc-citations">
                  {answer.citations.map((citation, index) => (
                    <button
                      type="button"
                      key={index}
                      title={citation.quote}
                      aria-pressed={isSelectedCitation(citation)}
                      onClick={() => showCitation(citation)}
                    >
                      <FileText size={11} />
                      {citation.startLine === citation.endLine
                        ? `Line ${citation.startLine}`
                        : `Lines ${citation.startLine}–${citation.endLine}`}
                      <ArrowRight size={11} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="doc-scope-note">
        <CircleAlert size={14} aria-hidden="true" />A transparent extraction prototype, not a
        general document reader. Text-based PDFs only; no OCR. Tables and unusual layouts may lose
        structure. Always inspect the cited source.
      </p>
    </section>
  );
}
