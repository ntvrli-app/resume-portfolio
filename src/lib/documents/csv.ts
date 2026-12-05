import type { Evidence } from './types';

export interface CsvRow {
  cells: string[];
  evidence: Evidence;
}

/** A bounded RFC-4180-style parser. It never evaluates formulas or creates HTML. */
export function parseCsv(text: string, maxRows = 2000, maxColumns = 100): CsvRow[] {
  const rows: CsvRow[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let afterQuote = false;
  let atCellStart = true;
  let rowStart = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  let line = 1;
  let rowLine = 1;
  let i = rowStart;

  const addCell = () => {
    cells.push(cell);
    if (cells.length > maxColumns) throw new Error(`CSV exceeds the ${maxColumns}-column limit.`);
    cell = '';
    atCellStart = true;
    afterQuote = false;
  };
  const addRow = (end: number) => {
    addCell();
    if (cells.some((value) => value.trim() !== '')) {
      rows.push({
        cells,
        evidence: {
          quote: text.slice(rowStart, end),
          startLine: rowLine,
          endLine: line,
          startOffset: rowStart,
          endOffset: end,
        },
      });
      if (rows.length > maxRows) throw new Error(`CSV exceeds the ${maxRows}-row limit.`);
    }
    cells = [];
  };

  while (i < text.length) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        quoted = false;
        afterQuote = true;
      } else {
        if (char === '\n' || (char === '\r' && text[i + 1] !== '\n')) line++;
        cell += char;
      }
      i++;
      continue;
    }
    if (char === ',' || char === '\n' || char === '\r') {
      if (char === ',') addCell();
      else {
        addRow(i);
        if (char === '\r' && text[i + 1] === '\n') i++;
        line++;
        rowLine = line;
        rowStart = i + 1;
      }
      i++;
      continue;
    }
    if (char === '"') {
      if (!atCellStart) throw new Error(`Malformed CSV: unexpected quote on line ${line}.`);
      quoted = true;
      atCellStart = false;
      i++;
      continue;
    }
    if (afterQuote) {
      if (char === ' ' || char === '\t') {
        i++;
        continue;
      }
      throw new Error(`Malformed CSV: unexpected content after a closing quote on line ${line}.`);
    }
    cell += char;
    atCellStart = false;
    i++;
  }
  if (quoted) throw new Error(`Malformed CSV: unclosed quoted field starting on line ${rowLine}.`);
  if (rowStart < text.length || cell || cells.length) addRow(text.length);
  if (rows.length > 1 && rows.some((row) => row.cells.length !== rows[0].cells.length)) {
    throw new Error('Malformed CSV: rows contain different numbers of columns.');
  }
  return rows;
}
