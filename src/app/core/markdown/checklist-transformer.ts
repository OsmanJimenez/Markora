const TASK_LINE_REGEX = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\])(?=\s|$)/;
const FENCE_OPEN_REGEX = /^\s*(?:>\s*)*(`{3,}|~{3,})/;

export interface TaskLineMatch {
  line: number; // 1-based
  checked: boolean;
}

/**
 * Finds all real GFM task list lines in Markdown, ignoring fenced code blocks.
 */
export function findTaskLines(markdown: string): TaskLineMatch[] {
  const lines = markdown.split(/\r?\n/);
  const results: TaskLineMatch[] = [];
  let activeFenceChar: string | null = null;
  let activeFenceLen = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = FENCE_OPEN_REGEX.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      const char = marker[0];
      if (activeFenceChar === null) {
        activeFenceChar = char;
        activeFenceLen = marker.length;
        continue;
      }
      if (char === activeFenceChar && marker.length >= activeFenceLen) {
        // Closing fence only if nothing else follows except whitespace
        const after = line.slice(line.indexOf(marker) + marker.length).trim();
        if (after.length === 0) {
          activeFenceChar = null;
          activeFenceLen = 0;
          continue;
        }
      }
    }

    if (activeFenceChar !== null) {
      continue;
    }

    const match = TASK_LINE_REGEX.exec(line);
    if (match) {
      results.push({
        line: i + 1,
        checked: match[2].toLowerCase() === 'x',
      });
    }
  }

  return results;
}

/**
 * Toggles a single task checkbox at the exact 1-based source line number.
 * Modifies ONLY the `[ ]` / `[x]` marker on that line; ignores lines inside fenced code blocks.
 * Preserves original line endings (\n or \r\n) and all surrounding content.
 */
export function toggleTaskAtLine(
  markdown: string,
  lineNumber1Based: number,
  nextChecked?: boolean,
): string {
  if (lineNumber1Based < 1 || !Number.isInteger(lineNumber1Based)) {
    return markdown;
  }

  const lineEnding = markdown.includes('\r\n') ? '\r\n' : '\n';
  const lines = markdown.split(/\r?\n/);
  const targetIndex = lineNumber1Based - 1;

  if (targetIndex >= lines.length) {
    return markdown;
  }

  // Verify the target line is NOT inside a fenced code block
  let activeFenceChar: string | null = null;
  let activeFenceLen = 0;

  for (let i = 0; i <= targetIndex; i++) {
    const line = lines[i];
    const fenceMatch = FENCE_OPEN_REGEX.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      const char = marker[0];
      if (activeFenceChar === null) {
        activeFenceChar = char;
        activeFenceLen = marker.length;
        if (i === targetIndex) {
          return markdown;
        }
        continue;
      }
      if (char === activeFenceChar && marker.length >= activeFenceLen) {
        const after = line.slice(line.indexOf(marker) + marker.length).trim();
        if (after.length === 0) {
          activeFenceChar = null;
          activeFenceLen = 0;
          if (i === targetIndex) {
            return markdown;
          }
          continue;
        }
      }
    }
  }

  if (activeFenceChar !== null) {
    return markdown;
  }

  const targetLine = lines[targetIndex];
  const match = TASK_LINE_REGEX.exec(targetLine);
  if (!match) {
    return markdown;
  }

  const currentlyChecked = match[2].toLowerCase() === 'x';
  const desiredChecked = nextChecked !== undefined ? nextChecked : !currentlyChecked;
  if (desiredChecked === currentlyChecked) {
    return markdown;
  }

  const replacementMarker = desiredChecked ? 'x' : ' ';
  lines[targetIndex] = targetLine.replace(
    TASK_LINE_REGEX,
    `$1${replacementMarker}$3`,
  );

  return lines.join(lineEnding);
}
