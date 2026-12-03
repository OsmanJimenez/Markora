import { MarkdownDocument, SearchMatch } from '../models/markdown-document.model';

/**
 * Pure local search across active documents by title and content.
 * Returns structured matches with 1-based line numbers and compact snippets.
 */
export function searchDocuments(
  documents: readonly MarkdownDocument[],
  rawQuery: string,
  maxMatchesPerDoc = 5,
): SearchMatch[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return [];
  }

  const results: SearchMatch[] = [];

  for (const doc of documents) {
    let docMatches = 0;

    if (doc.title.toLowerCase().includes(query)) {
      results.push({
        documentId: doc.id,
        documentTitle: doc.title,
        line: 1,
        snippet: doc.title,
        matchType: 'title',
      });
      docMatches += 1;
    }

    const lines = doc.content.split(/\r?\n/);
    for (let i = 0; i < lines.length && docMatches < maxMatchesPerDoc; i++) {
      const lineText = lines[i];
      const idx = lineText.toLowerCase().indexOf(query);
      if (idx !== -1) {
        const start = Math.max(0, idx - 40);
        const end = Math.min(lineText.length, idx + query.length + 60);
        const prefix = start > 0 ? '…' : '';
        const suffix = end < lineText.length ? '…' : '';
        results.push({
          documentId: doc.id,
          documentTitle: doc.title,
          line: i + 1,
          snippet: `${prefix}${lineText.slice(start, end).trim()}${suffix}`,
          matchType: 'content',
        });
        docMatches += 1;
      }
    }
  }

  return results;
}

/**
 * Highlights query occurrences inside plain text by returning segments (safe, no raw HTML).
 */
export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

export function splitHighlightSegments(text: string, rawQuery: string): HighlightSegment[] {
  const query = rawQuery.trim();
  if (!query) {
    return [{ text, highlighted: false }];
  }

  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const segments: HighlightSegment[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const found = lowerText.indexOf(lowerQuery, cursor);
    if (found === -1) {
      segments.push({ text: text.slice(cursor), highlighted: false });
      break;
    }
    if (found > cursor) {
      segments.push({ text: text.slice(cursor, found), highlighted: false });
    }
    segments.push({
      text: text.slice(found, found + query.length),
      highlighted: true,
    });
    cursor = found + query.length;
  }

  return segments;
}
