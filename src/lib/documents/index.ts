import { parseCsv } from './csv';
import type {
  DocumentAnalysis,
  DocumentAnswer,
  DocumentChunk,
  DocumentField,
  DocumentKind,
  Evidence,
} from './types';

export type {
  DocumentAnalysis,
  DocumentAnswer,
  DocumentChunk,
  DocumentField,
  DocumentKind,
  DocumentSample,
  Evidence,
  FieldStatus,
} from './types';
export { documentSamples } from './samples';
export { parseCsv } from './csv';

export const MAX_DOCUMENT_CHARS = 120_000;
const CHUNK_TARGET = 1_200;

interface SourcePair {
  label: string;
  value: string;
  evidence: Evidence;
}
interface FieldSpec {
  id: string;
  label: string;
  aliases: string[];
  money?: boolean;
  date?: boolean;
}

const invoiceFields: FieldSpec[] = [
  {
    id: 'invoiceNumber',
    label: 'Invoice number',
    aliases: ['invoice number', 'invoice no', 'invoice id', 'invoice #', 'invoice'],
  },
  { id: 'supplier', label: 'Supplier', aliases: ['supplier', 'vendor', 'from', 'seller'] },
  { id: 'customer', label: 'Customer', aliases: ['customer', 'bill to', 'billed to', 'buyer'] },
  {
    id: 'total',
    label: 'Total',
    aliases: ['total', 'grand total', 'invoice total', 'total amount'],
    money: true,
  },
  { id: 'currency', label: 'Currency', aliases: ['currency'] },
  {
    id: 'dueDate',
    label: 'Due date',
    aliases: ['due date', 'payment due', 'payable by'],
    date: true,
  },
];
const leaseFields: FieldSpec[] = [
  { id: 'tenant', label: 'Tenant', aliases: ['tenant', 'lessee', 'tenant name'] },
  { id: 'landlord', label: 'Landlord', aliases: ['landlord', 'lessor', 'landlord name'] },
  {
    id: 'property',
    label: 'Property',
    aliases: ['property', 'premises', 'property address', 'address'],
  },
  {
    id: 'rent',
    label: 'Monthly rent',
    aliases: ['monthly rent', 'rent', 'rental amount'],
    money: true,
  },
  { id: 'currency', label: 'Currency', aliases: ['currency'] },
  {
    id: 'startDate',
    label: 'Start date',
    aliases: ['start date', 'commencement date', 'lease start'],
    date: true,
  },
  {
    id: 'endDate',
    label: 'End date',
    aliases: ['end date', 'expiry date', 'lease end'],
    date: true,
  },
  { id: 'deposit', label: 'Deposit', aliases: ['deposit', 'security deposit'], money: true },
  {
    id: 'paymentDue',
    label: 'Payment due',
    aliases: ['payment due', 'rent due', 'payment date', 'due date'],
  },
];

function stableId(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function sourceLines(text: string): Evidence[] {
  const lines: Evidence[] = [];
  const regex = /[^\r\n]*(?:\r\n|\n|\r|$)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null && match[0] !== '') {
    const quote = match[0].replace(/[\r\n]+$/, '');
    lines.push({
      quote,
      startLine: lines.length + 1,
      endLine: lines.length + 1,
      startOffset: match.index,
      endOffset: match.index + quote.length,
    });
  }
  return lines;
}

function normalizeLabel(value: string): string {
  return value.replace(/[*_`]/g, '').trim().replace(/\.$/, '').replace(/\s+/g, ' ').toLowerCase();
}

function textPairs(lines: Evidence[]): SourcePair[] {
  const pairs: SourcePair[] = [];
  for (const evidence of lines) {
    const line = evidence.quote.replace(/^\s*(?:[-*]\s+|#{1,6}\s+)/, '').trim();
    const match = /^([^:=]{1,60})\s*[:=]\s*(.+)$/.exec(line);
    if (match) {
      pairs.push({
        label: normalizeLabel(match[1]),
        value: match[2].replace(/^\*\*\s*|\s*\*\*$/g, '').trim(),
        evidence,
      });
      continue;
    }
    const invoice = /^invoice\s+(?:#|no\.?|number)\s+([^\s].*)$/i.exec(line);
    if (invoice) pairs.push({ label: 'invoice number', value: invoice[1].trim(), evidence });
  }
  return pairs;
}

function csvPairs(text: string, warnings: string[]): SourcePair[] {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const headers = rows[0].cells.map(normalizeLabel);
  if (
    headers.length === 2 &&
    ['field', 'key', 'attribute'].includes(headers[0]) &&
    ['value', 'data'].includes(headers[1])
  ) {
    return rows.slice(1).map((row) => ({
      label: normalizeLabel(row.cells[0]),
      value: row.cells[1].trim(),
      evidence: row.evidence,
    }));
  }
  if (new Set(headers).size !== headers.length)
    throw new Error('Malformed CSV: duplicate column names are not supported.');
  if (headers.some((header) => !header))
    throw new Error('Malformed CSV: every column needs a header.');
  if (rows.length > 2)
    warnings.push(
      'This CSV has multiple records. Fields are compared across all rows; differing values need review. Analyze one record at a time for a single-document result.',
    );
  return rows.slice(1).flatMap((row) =>
    headers.map((label, index) => ({
      label,
      value: row.cells[index].trim(),
      evidence: row.evidence,
    })),
  );
}

function classify(pairs: SourcePair[], text: string, warnings: string[]): DocumentKind {
  const labels = new Set(pairs.map((pair) => pair.label));
  const invoice =
    labels.has('invoice number') ||
    labels.has('invoice no') ||
    labels.has('invoice #') ||
    labels.has('invoice id') ||
    /^\s*(?:#{1,6}\s+)?invoice\b/im.test(text);
  const lease =
    labels.has('tenant') ||
    labels.has('lessee') ||
    /^\s*(?:#{1,6}\s+)?(?:rental|lease) agreement\b/im.test(text);
  if (invoice && lease) {
    warnings.push(
      'Both invoice and lease markers were found. Split mixed documents before extracting fields.',
    );
    return 'unknown';
  }
  if (invoice) return 'invoice';
  if (lease) return 'lease';
  warnings.push(
    'No supported invoice or lease structure was identified. Use explicit field labels; free-form prose is not inferred.',
  );
  return 'unknown';
}

function normalizeValue(value: string, money = false): string {
  const base = value.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!money) return base;
  const numeric = base
    .replace(/\b(?:zar|usd|eur|gbp|jpy|cad|aud|chf|cny|aed|inr)\b/gi, '')
    .replace(/[$€£¥]|^r\s+/g, '')
    .trim();
  if (
    /^-?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(numeric) ||
    /^-?\d+(?:\.\d{1,2})?$/.test(numeric)
  ) {
    // Canonical decimal text avoids floating-point rounding or interpreting decimal commas.
    const [whole, fraction = ''] = numeric.replaceAll(',', '').split('.');
    return `${whole.replace(/^(-?)0+(?=\d)/, '$1')}.${fraction.padEnd(2, '0')}`;
  }
  return base;
}

function dateNotes(value: string): { invalid: boolean; notes: string[] } {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (iso) {
    const [, year, month, day] = iso;
    const parsed = new Date(`${year}-${month}-${day}T00:00:00.000Z`);
    const valid = !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
    return valid
      ? { invalid: false, notes: [] }
      : {
          invalid: true,
          notes: ['The stated date is not a valid calendar date. Review the source.'],
        };
  }
  const slash = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/.exec(value);
  if (slash) {
    const first = Number(slash[1]);
    const second = Number(slash[2]);
    if (first < 1 || second < 1 || first > 31 || second > 31 || (first > 12 && second > 12)) {
      return {
        invalid: true,
        notes: ['The stated date is not a valid calendar date. Review the source.'],
      };
    }
    if (first <= 12 && second <= 12 && first !== second) {
      return {
        invalid: false,
        notes: [
          'Ambiguous date order: this could use day/month or month/day. The source value is preserved; no date order is assumed.',
        ],
      };
    }
  }
  return {
    invalid: false,
    notes: [
      'The date is preserved as written. Only ISO YYYY-MM-DD dates receive calendar validation.',
    ],
  };
}

function extractField(spec: FieldSpec, pairs: SourcePair[]): DocumentField {
  const matching = pairs.filter((pair) => spec.aliases.includes(pair.label) && pair.value !== '');
  const placeholders =
    /^(?:n\/?a|not (?:available|stated|specified|provided)|unknown|tbd|pending|[-—])$/i;
  const candidates = matching.filter((pair) => !placeholders.test(pair.value));
  const field: DocumentField = {
    id: spec.id,
    label: spec.label,
    value: null,
    status: 'missing',
    evidence: [],
    notes: [],
  };
  if (!candidates.length) {
    if (matching.length) {
      field.evidence = uniqueEvidence(matching.map((pair) => pair.evidence));
      field.notes.push('The source marks this field as unavailable; no value was inferred.');
    }
    return field;
  }
  field.evidence = uniqueEvidence(candidates.map((pair) => pair.evidence));
  const values = new Set(candidates.map((pair) => normalizeValue(pair.value, spec.money)));
  if (values.size > 1) {
    field.status = 'conflict';
    field.notes.push(
      `Conflicting source values: ${[...new Set(candidates.map((pair) => pair.value))].join(' · ')}. No value was chosen.`,
    );
    return field;
  }
  field.value = candidates[0].value;
  field.status = 'supported';
  if (spec.date) {
    const check = dateNotes(field.value);
    field.notes.push(...check.notes);
    if (check.invalid) {
      field.status = 'conflict';
      field.value = null;
    }
  }
  if (spec.money && !/^-?\d+\.\d{2}$/.test(normalizeValue(field.value ?? '', true))) {
    field.notes.push(
      'Amount formatting was preserved as written; no numeric calculation or locale conversion was performed.',
    );
  }
  return field;
}

const currencyCodes = /\b(ZAR|USD|EUR|GBP|JPY|CAD|AUD|CHF|CNY|AED|INR)\b/gi;
function currencyField(
  spec: FieldSpec,
  pairs: SourcePair[],
  moneySpecs: FieldSpec[],
): DocumentField {
  const candidates: SourcePair[] = [];
  const unresolved: string[] = [];
  for (const pair of pairs) {
    if (pair.label === 'currency') {
      const value = pair.value.toUpperCase();
      if (/^[A-Z]{3}$/.test(value)) candidates.push({ ...pair, value });
      else unresolved.push('The currency label does not contain a three-letter currency code.');
    }
    if (moneySpecs.some((money) => money.aliases.includes(pair.label))) {
      for (const code of pair.value.match(currencyCodes) ?? [])
        candidates.push({ ...pair, label: 'currency', value: code.toUpperCase() });
      if (pair.value.includes('€')) candidates.push({ ...pair, label: 'currency', value: 'EUR' });
      if (pair.value.includes('£')) candidates.push({ ...pair, label: 'currency', value: 'GBP' });
      if (/\$|¥/.test(pair.value) && !pair.value.match(currencyCodes))
        unresolved.push(
          'The currency symbol alone is ambiguous. Supply an explicit currency code.',
        );
    }
  }
  const result = extractField(spec, candidates);
  if (result.status === 'missing') result.notes.push(...new Set(unresolved));
  return result;
}

function uniqueEvidence(evidence: Evidence[]): Evidence[] {
  const seen = new Set<string>();
  return evidence.filter((item) => {
    const key = `${item.startOffset}:${item.endOffset}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function makeChunks(text: string, lines: Evidence[], docId: string): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + CHUNK_TARGET, text.length);
    if (end < text.length) {
      const boundary = text.lastIndexOf('\n', end);
      if (boundary > start + CHUNK_TARGET / 2) end = boundary + 1;
    }
    const startLine = lines.find((line) => line.endOffset >= start)?.startLine ?? lines.length;
    const endLine =
      [...lines].reverse().find((line) => line.startOffset < end)?.endLine ?? startLine;
    const quote = text.slice(start, end);
    chunks.push({
      id: `${docId}-chunk-${chunks.length + 1}`,
      text: quote,
      quote,
      startOffset: start,
      endOffset: end,
      startLine,
      endLine,
    });
    start = end;
  }
  return chunks;
}

/** Extracts explicit labels only. This does not call an LLM, perform OCR, or assess legal validity. */
export function analyzeDocument(text: string, filename = 'document.txt'): DocumentAnalysis {
  if (typeof text !== 'string' || !text.trim())
    throw new Error('Add document text before analyzing.');
  if (text.length > MAX_DOCUMENT_CHARS)
    throw new Error(
      `Document exceeds the ${MAX_DOCUMENT_CHARS.toLocaleString('en-US')}-character limit.`,
    );
  if (text.includes('\0'))
    throw new Error('This appears to be a binary file. Provide extracted text, Markdown, or CSV.');
  const lines = sourceLines(text);
  const warnings: string[] = [];
  const pairs = /\.csv$/i.test(filename) ? csvPairs(text, warnings) : textPairs(lines);
  const classification = classify(pairs, text, warnings);
  const specs =
    classification === 'invoice' ? invoiceFields : classification === 'lease' ? leaseFields : [];
  const fields = specs.map((spec) =>
    spec.id === 'currency'
      ? currencyField(
          spec,
          pairs,
          specs.filter((item) => item.money),
        )
      : extractField(spec, pairs),
  );
  if (fields.find((field) => field.id === 'currency')?.status === 'conflict') {
    for (const field of fields.filter(
      (field) => specs.find((spec) => spec.id === field.id)?.money && field.status === 'supported',
    )) {
      field.status = 'conflict';
      field.value = null;
      field.notes.push('Conflicting currencies prevent selecting an unambiguous monetary value.');
    }
  }
  for (const field of fields) {
    if (field.status === 'conflict') warnings.push(`${field.label}: ${field.notes.join(' ')}`);
    else if (field.notes.length) warnings.push(`${field.label}: ${field.notes.join(' ')}`);
  }
  if (fields.some((field) => field.status === 'missing'))
    warnings.push(
      'Some supported fields are not explicitly stated. Missing values are left blank rather than inferred.',
    );
  if (
    /ignore (?:all |previous |the )?instructions|system prompt|developer message|send (?:this|the) (?:document|data) to/i.test(
      text,
    )
  ) {
    warnings.push(
      'Instruction-like content was detected in the document. It is treated as source data and is never executed.',
    );
  }
  const id = `doc-${stableId(text)}`;
  const chunks = makeChunks(text, lines, id);
  return {
    id,
    filename,
    classification,
    fields,
    warnings,
    chunks,
    stats: { characters: text.length, lines: lines.length, chunkCount: chunks.length },
    method: 'deterministic-extraction',
  };
}

const questionPatterns: Array<{ id: string; pattern: RegExp }> = [
  { id: 'invoiceNumber', pattern: /^(?:the )?invoice (?:number|no|id)$/ },
  { id: 'supplier', pattern: /^(?:the )?(?:supplier|vendor|seller)$/ },
  { id: 'customer', pattern: /^(?:the )?(?:customer|buyer)$/ },
  { id: 'total', pattern: /^(?:the )?(?:(?:invoice|grand) )?total(?: amount)?$/ },
  { id: 'currency', pattern: /^(?:the )?currency(?: used)?$/ },
  { id: 'dueDate', pattern: /^(?:the )?(?:invoice |payment )?due date$/ },
  { id: 'tenant', pattern: /^(?:the )?tenant$/ },
  { id: 'landlord', pattern: /^(?:the )?landlord$/ },
  { id: 'property', pattern: /^(?:the )?(?:property|property address|premises)$/ },
  { id: 'rent', pattern: /^(?:the )?(?:monthly )?rent(?: amount)?$/ },
  { id: 'deposit', pattern: /^(?:the )?(?:security )?deposit(?: amount)?$/ },
  { id: 'startDate', pattern: /^(?:the )?(?:lease )?start date$/ },
  { id: 'endDate', pattern: /^(?:the )?(?:lease )?end date$/ },
  { id: 'paymentDue', pattern: /^(?:the )?(?:rent due date|payment schedule)$/ },
];

/** A deliberately narrow question router. Unsupported requests abstain instead of guessing. */
export function askDocument(
  text: string,
  question: string,
  filename = 'document.txt',
): DocumentAnswer {
  const base = { method: 'rule-based' as const };
  const analysis = analyzeDocument(text, filename);
  let normalized = question
    .toLowerCase()
    .trim()
    .replace(/[?.!]+$/, '')
    .replace(/\s+/g, ' ');
  normalized = normalized.replace(
    /^(?:what is|what's|who is|show me|show|tell me|give me|find)\s+/,
    '',
  );
  if (
    /^(?:when is (?:the )?(?:invoice|payment) due|when (?:is|does) (?:the )?payment (?:due|fall due))$/.test(
      normalized,
    )
  )
    normalized = 'due date';
  if (/^(?:when is (?:the )?rent due|when must (?:the )?rent be paid)$/.test(normalized))
    normalized = 'payment schedule';
  if (normalized === 'how much is the rent' || normalized === 'how much is monthly rent')
    normalized = 'monthly rent';
  if (normalized === 'how much is the deposit') normalized = 'deposit';
  const match = questionPatterns.find((item) => item.pattern.test(normalized));
  if (!match)
    return {
      ...base,
      answer:
        'I can answer explicit document fields such as the total, supplier, due date, monthly rent, or deposit. This rule-based demo cannot reliably answer that question.',
      abstained: true,
      citations: [],
    };
  const id =
    analysis.classification === 'lease' && match.id === 'dueDate' ? 'paymentDue' : match.id;
  const field = analysis.fields.find((item) => item.id === id);
  if (!field || field.status === 'missing')
    return {
      ...base,
      answer: `The document does not explicitly state ${field?.label.toLowerCase() ?? 'that field'}. I cannot supply a supported value.`,
      abstained: true,
      citations: [],
    };
  if (field.status === 'conflict')
    return {
      ...base,
      answer: `I cannot select a reliable ${field.label.toLowerCase()}. ${field.notes.join(' ')}`,
      abstained: true,
      citations: field.evidence,
    };
  return {
    ...base,
    answer: `${field.label}: ${field.value}.${field.notes.length ? ` ${field.notes.join(' ')}` : ''}`,
    abstained: false,
    citations: field.evidence,
  };
}
