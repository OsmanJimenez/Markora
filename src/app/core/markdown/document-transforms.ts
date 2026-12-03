import { DocumentHeading, SourceBlockRange } from '../models/markdown-document.model';

const FENCE_REGEX = /^\s*(?:>\s*)*(`{3,}|~{3,})/;
const ATX_HEADING_REGEX = /^(\s*)(#{1,6})(\s+)(.*)$/;

export function detectLineEnding(markdown: string): '\r\n' | '\n' {
  return markdown.includes('\r\n') ? '\r\n' : '\n';
}

export function getLineCharRange(
  markdown: string,
  startLine1Based: number,
  endLine1Based: number,
): { from: number; to: number; text: string } {
  const lines = markdown.split(/\r?\n/);
  const lineEnding = detectLineEnding(markdown);
  const clampedStart = Math.max(1, Math.min(lines.length, startLine1Based));
  const clampedEnd = Math.max(clampedStart, Math.min(lines.length, endLine1Based));

  let from = 0;
  for (let i = 0; i < clampedStart - 1; i++) {
    from += lines[i].length + lineEnding.length;
  }

  let to = from;
  for (let i = clampedStart - 1; i < clampedEnd; i++) {
    to += lines[i].length;
    if (i < clampedEnd - 1) {
      to += lineEnding.length;
    }
  }

  return {
    from,
    to,
    text: lines.slice(clampedStart - 1, clampedEnd).join(lineEnding),
  };
}

export function replaceLineRange(
  markdown: string,
  startLine1Based: number,
  endLine1Based: number,
  replacement: string,
): string {
  const lineEnding = detectLineEnding(markdown);
  const lines = markdown.split(/\r?\n/);
  const startIdx = Math.max(0, startLine1Based - 1);
  const endIdx = Math.min(lines.length, endLine1Based);
  const replacementLines = replacement.split(/\r?\n/);
  const next = [...lines.slice(0, startIdx), ...replacementLines, ...lines.slice(endIdx)];
  return next.join(lineEnding);
}

export function duplicateBlock(
  markdown: string,
  startLine1Based: number,
  endLine1Based: number,
): string {
  const lineEnding = detectLineEnding(markdown);
  const lines = markdown.split(/\r?\n/);
  const startIdx = Math.max(0, startLine1Based - 1);
  const endIdx = Math.min(lines.length, endLine1Based);
  const slice = lines.slice(startIdx, endIdx);
  if (slice.length === 0) {
    return markdown;
  }
  const next = [...lines.slice(0, endIdx), '', ...slice, ...lines.slice(endIdx)];
  return next.join(lineEnding);
}

export function deleteBlock(
  markdown: string,
  startLine1Based: number,
  endLine1Based: number,
): string {
  const lineEnding = detectLineEnding(markdown);
  const lines = markdown.split(/\r?\n/);
  const startIdx = Math.max(0, startLine1Based - 1);
  let endIdx = Math.min(lines.length, endLine1Based);

  // Absorb one trailing blank line to avoid leaving double empty gaps
  if (endIdx < lines.length && lines[endIdx].trim() === '') {
    endIdx += 1;
  }

  const next = [...lines.slice(0, startIdx), ...lines.slice(endIdx)];
  return next.join(lineEnding);
}

export function moveBlockRelative(
  markdown: string,
  blocks: readonly SourceBlockRange[],
  blockStartLine: number,
  direction: 'up' | 'down',
): string {
  const index = blocks.findIndex((b) => b.startLine === blockStartLine);
  if (index === -1) {
    return markdown;
  }
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= blocks.length) {
    return markdown;
  }

  const first = direction === 'up' ? blocks[targetIndex] : blocks[index];
  const second = direction === 'up' ? blocks[index] : blocks[targetIndex];
  const lineEnding = detectLineEnding(markdown);
  const lines = markdown.split(/\r?\n/);

  const before = lines.slice(0, first.startLine - 1);
  const firstSlice = lines.slice(first.startLine - 1, first.endLine);
  const between = lines.slice(first.endLine, second.startLine - 1);
  const secondSlice = lines.slice(second.startLine - 1, second.endLine);
  const after = lines.slice(second.endLine);

  const separator = between.length > 0 ? between : [''];
  return [...before, ...secondSlice, ...separator, ...firstSlice, ...after].join(lineEnding);
}

/**
 * Enriches headings with exact 1-based inclusive section endLine,
 * spanning all nested subsections until the next heading of equal or higher level.
 */
export function computeHeadingEndLines(
  markdown: string,
  headings: readonly Omit<DocumentHeading, 'endLine'>[],
): DocumentHeading[] {
  const totalLines = Math.max(1, markdown.split(/\r?\n/).length);
  return headings.map((heading, idx) => {
    let endLine = totalLines;
    for (let j = idx + 1; j < headings.length; j++) {
      if (headings[j].level <= heading.level) {
        endLine = Math.max(heading.line, headings[j].line - 1);
        break;
      }
    }
    return { ...heading, endLine };
  });
}

export function changeHeadingLevel(
  markdown: string,
  lineNumber1Based: number,
  delta: -1 | 1,
): string {
  const lineEnding = detectLineEnding(markdown);
  const lines = markdown.split(/\r?\n/);
  const idx = lineNumber1Based - 1;
  if (idx < 0 || idx >= lines.length) {
    return markdown;
  }

  // Ensure line is not inside a fenced code block
  if (isLineInsideCodeFence(lines, idx)) {
    return markdown;
  }

  const match = ATX_HEADING_REGEX.exec(lines[idx]);
  if (!match) {
    return markdown;
  }

  const currentLevel = match[2].length;
  const nextLevel = Math.max(1, Math.min(6, currentLevel + delta));
  if (nextLevel === currentLevel) {
    return markdown;
  }

  lines[idx] = `${match[1]}${'#'.repeat(nextLevel)}${match[3]}${match[4]}`;
  return lines.join(lineEnding);
}

export function moveHeadingSection(
  markdown: string,
  headings: readonly DocumentHeading[],
  sourceIndex: number,
  direction: 'up' | 'down',
): string {
  const source = headings[sourceIndex];
  if (!source) {
    return markdown;
  }

  // Find adjacent sibling heading (same or higher level boundary)
  let siblingIndex = -1;
  if (direction === 'up') {
    for (let i = sourceIndex - 1; i >= 0; i--) {
      if (headings[i].level === source.level) {
        siblingIndex = i;
        break;
      }
      if (headings[i].level < source.level) {
        break;
      }
    }
  } else {
    for (let i = sourceIndex + 1; i < headings.length; i++) {
      if (headings[i].level === source.level) {
        siblingIndex = i;
        break;
      }
      if (headings[i].level < source.level) {
        break;
      }
    }
  }

  if (siblingIndex === -1) {
    return markdown;
  }

  const sibling = headings[siblingIndex];
  const first = direction === 'up' ? sibling : source;
  const second = direction === 'up' ? source : sibling;
  const lineEnding = detectLineEnding(markdown);
  const lines = markdown.split(/\r?\n/);

  const before = lines.slice(0, first.line - 1);
  const firstSlice = trimTrailingEmpty(lines.slice(first.line - 1, first.endLine));
  const secondSlice = trimTrailingEmpty(lines.slice(second.line - 1, second.endLine));
  const after = lines.slice(second.endLine);

  const combined = [...before, ...secondSlice, '', ...firstSlice];
  if (after.length > 0 && after[0].trim() !== '') {
    combined.push('');
  }
  combined.push(...after);
  return combined.join(lineEnding);
}

export function extractSectionMarkdown(markdown: string, heading: DocumentHeading): string {
  return getLineCharRange(markdown, heading.line, heading.endLine).text;
}

export function deleteHeadingSection(markdown: string, heading: DocumentHeading): string {
  return deleteBlock(markdown, heading.line, heading.endLine);
}

export function isLineInsideCodeFence(lines: readonly string[], targetIndex0Based: number): boolean {
  let activeChar: string | null = null;
  let activeLen = 0;

  for (let i = 0; i <= targetIndex0Based && i < lines.length; i++) {
    const match = FENCE_REGEX.exec(lines[i]);
    if (match) {
      const marker = match[1];
      const char = marker[0];
      if (activeChar === null) {
        activeChar = char;
        activeLen = marker.length;
        if (i === targetIndex0Based) {
          return true;
        }
      } else if (char === activeChar && marker.length >= activeLen) {
        const rest = lines[i].slice(lines[i].indexOf(marker) + marker.length).trim();
        if (rest.length === 0) {
          activeChar = null;
          activeLen = 0;
          if (i === targetIndex0Based) {
            return true;
          }
        }
      }
    }
  }

  return activeChar !== null;
}

function trimTrailingEmpty(lines: string[]): string[] {
  const copy = [...lines];
  while (copy.length > 1 && copy[copy.length - 1].trim() === '') {
    copy.pop();
  }
  return copy;
}
