export type TableAlignment = 'none' | 'left' | 'center' | 'right';

export interface ParsedMarkdownTable {
  headers: string[];
  alignments: TableAlignment[];
  rows: string[][];
  startLine: number;
  endLine: number;
}

/**
 * Splits a single GFM table row into cells while respecting escaped pipes (`\|`)
 * and pipes inside inline code spans (`` `a|b` ``).
 */
export function splitTableRow(rawLine: string): string[] {
  let line = rawLine.trim();
  if (line.startsWith('|')) {
    line = line.slice(1);
  }
  if (line.endsWith('|') && !line.endsWith('\\|')) {
    line = line.slice(0, -1);
  }

  const cells: string[] = [];
  let current = '';
  let inCode = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '\\' && i + 1 < line.length && line[i + 1] === '|') {
      current += '\\|';
      i += 1;
      continue;
    }
    if (ch === '`') {
      inCode = !inCode;
      current += ch;
      continue;
    }
    if (ch === '|' && !inCode) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());

  return cells;
}

export function parseAlignmentCell(cell: string): TableAlignment {
  const trimmed = cell.trim();
  const startsColon = trimmed.startsWith(':');
  const endsColon = trimmed.endsWith(':');
  if (startsColon && endsColon) {
    return 'center';
  }
  if (startsColon) {
    return 'left';
  }
  if (endsColon) {
    return 'right';
  }
  return 'none';
}

export function isSeparatorRow(rawLine: string): boolean {
  const cells = splitTableRow(rawLine);
  if (cells.length === 0) {
    return false;
  }
  return cells.every((cell) => /^:?-{1,}:?$/.test(cell.trim()));
}

/**
 * Parses a GFM Markdown table from a 1-based inclusive line range.
 * Normalizes ragged rows to the maximum column count safely.
 */
export function parseMarkdownTableAt(
  markdown: string,
  startLine1Based: number,
  endLine1Based: number,
): ParsedMarkdownTable | null {
  const lines = markdown.split(/\r?\n/);
  const startIdx = Math.max(0, startLine1Based - 1);
  const endIdx = Math.min(lines.length, endLine1Based);
  const slice = lines.slice(startIdx, endIdx).filter((l) => l.trim().length > 0);

  if (slice.length < 2 || !isSeparatorRow(slice[1])) {
    return null;
  }

  const rawHeaders = splitTableRow(slice[0]);
  const rawAligns = splitTableRow(slice[1]).map(parseAlignmentCell);
  const rawRows = slice.slice(2).map(splitTableRow);

  const colCount = Math.max(
    rawHeaders.length,
    rawAligns.length,
    ...rawRows.map((r) => r.length),
  );

  const headers = Array.from({ length: colCount }, (_, i) => rawHeaders[i] ?? `Columna ${i + 1}`);
  const alignments: TableAlignment[] = Array.from(
    { length: colCount },
    (_, i) => rawAligns[i] ?? 'none',
  );
  const rows = rawRows.map((row) =>
    Array.from({ length: colCount }, (_, i) => row[i] ?? ''),
  );

  return {
    headers,
    alignments,
    rows,
    startLine: startLine1Based,
    endLine: endLine1Based,
  };
}

function escapeCellForGfm(value: string): string {
  // Replace unescaped newlines with spaces (GFM tables are single-line cells)
  const singleLine = value.replace(/\r?\n/g, ' ').trim();
  // Escape bare pipes outside backticks unless already escaped
  let result = '';
  let inCode = false;
  for (let i = 0; i < singleLine.length; i++) {
    const ch = singleLine[i];
    if (ch === '\\' && singleLine[i + 1] === '|') {
      result += '\\|';
      i += 1;
      continue;
    }
    if (ch === '`') {
      inCode = !inCode;
      result += ch;
      continue;
    }
    if (ch === '|' && !inCode) {
      result += '\\|';
      continue;
    }
    result += ch;
  }
  return result;
}

function formatAlignmentSeparator(alignment: TableAlignment, width: number): string {
  const dashCount = Math.max(3, width);
  switch (alignment) {
    case 'left':
      return `:${'-'.repeat(Math.max(2, dashCount - 1))}`;
    case 'right':
      return `${'-'.repeat(Math.max(2, dashCount - 1))}:`;
    case 'center':
      return `:${'-'.repeat(Math.max(1, dashCount - 2))}:`;
    default:
      return '-'.repeat(dashCount);
  }
}

/**
 * Serializes a ParsedMarkdownTable into cleanly aligned, GFM-compliant Markdown.
 */
export function serializeMarkdownTable(
  table: Pick<ParsedMarkdownTable, 'headers' | 'alignments' | 'rows'>,
): string {
  const colCount = Math.max(1, table.headers.length);
  const safeHeaders = Array.from({ length: colCount }, (_, i) =>
    escapeCellForGfm(table.headers[i] ?? ''),
  );
  const safeRows = table.rows.map((row) =>
    Array.from({ length: colCount }, (_, i) => escapeCellForGfm(row[i] ?? '')),
  );

  const widths = Array.from({ length: colCount }, (_, col) => {
    const headerLen = safeHeaders[col].length;
    const maxRowLen = safeRows.reduce((max, row) => Math.max(max, row[col].length), 0);
    return Math.max(3, headerLen, maxRowLen);
  });

  const renderRow = (cells: string[]): string =>
    `| ${cells.map((cell, i) => cell.padEnd(widths[i], ' ')).join(' | ')} |`;

  const headerLine = renderRow(safeHeaders);
  const separatorLine = `| ${widths
    .map((w, i) => formatAlignmentSeparator(table.alignments[i] ?? 'none', w))
    .join(' | ')} |`;
  const bodyLines = safeRows.map(renderRow);

  return [headerLine, separatorLine, ...bodyLines].join('\n');
}

/**
 * Conservatively detects whether clipboard plain text is TSV tabular data (e.g. Excel / Sheets).
 */
export function isTsvTabularText(rawText: string): boolean {
  const lines = rawText
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return false;
  }
  const tabCounts = lines.map((l) => (l.match(/\t/g) ?? []).length);
  if (tabCounts[0] < 1) {
    return false;
  }
  // At least 80% of rows must have at least 1 tab
  const tabularRows = tabCounts.filter((c) => c >= 1).length;
  return tabularRows / lines.length >= 0.8;
}

/**
 * Converts TSV clipboard text into a ParsedMarkdownTable.
 */
export function parseTsvToTable(rawText: string): ParsedMarkdownTable | null {
  const lines = rawText
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return null;
  }
  const grid = lines.map((l) => l.split('\t').map((cell) => cell.trim()));
  const colCount = Math.max(...grid.map((r) => r.length));
  if (colCount < 2) {
    return null;
  }

  const headers = Array.from({ length: colCount }, (_, i) => grid[0][i] || `Columna ${i + 1}`);
  const alignments: TableAlignment[] = Array.from({ length: colCount }, () => 'none');
  const rows = grid
    .slice(1)
    .map((r) => Array.from({ length: colCount }, (_, i) => r[i] ?? ''));

  return {
    headers,
    alignments,
    rows,
    startLine: 1,
    endLine: lines.length,
  };
}

/**
 * Detects if a 1-based cursor line is inside a GFM Markdown table and returns its inclusive line range.
 */
export function findTableRangeAtLine(
  markdown: string,
  lineNumber1Based: number,
): { startLine: number; endLine: number } | null {
  const lines = markdown.split(/\r?\n/);
  const idx = lineNumber1Based - 1;
  if (idx < 0 || idx >= lines.length) {
    return null;
  }
  if (!lines[idx].includes('|')) {
    return null;
  }

  let start = idx;
  while (start > 0 && lines[start - 1].includes('|') && lines[start - 1].trim().length > 0) {
    start -= 1;
  }

  let end = idx;
  while (end + 1 < lines.length && lines[end + 1].includes('|') && lines[end + 1].trim().length > 0) {
    end += 1;
  }

  if (end - start < 1 || !isSeparatorRow(lines[start + 1])) {
    return null;
  }

  return { startLine: start + 1, endLine: end + 1 };
}
