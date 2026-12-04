export type DocumentKind = 'invoice' | 'lease' | 'unknown';
export type FieldStatus = 'supported' | 'missing' | 'conflict';

/** UTF-16 offsets use String.slice(startOffset, endOffset); line numbers are 1-based. */
export interface Evidence {
  quote: string;
  startLine: number;
  endLine: number;
  startOffset: number;
  endOffset: number;
}

export interface DocumentField {
  id: string;
  label: string;
  value: string | null;
  status: FieldStatus;
  evidence: Evidence[];
  notes: string[];
}

export interface DocumentChunk extends Evidence {
  id: string;
  text: string;
}

export interface DocumentAnalysis {
  id: string;
  filename: string;
  classification: DocumentKind;
  fields: DocumentField[];
  warnings: string[];
  chunks: DocumentChunk[];
  stats: { characters: number; lines: number; chunkCount: number };
  method: 'deterministic-extraction';
}

export interface DocumentAnswer {
  answer: string;
  abstained: boolean;
  citations: Evidence[];
  method: 'rule-based';
}

export interface DocumentSample {
  id: string;
  name: string;
  filename: string;
  description: string;
  text: string;
}
