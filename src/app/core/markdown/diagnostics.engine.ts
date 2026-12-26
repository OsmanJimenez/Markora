import { isSafeRasterDataUrl } from '../io/local-raster-image';
import { MarkdownDiagnosticItem } from '../models/markdown-document.model';
import { replaceLineRange } from './document-transforms';
import { isSeparatorRow, parseMarkdownTableAt, serializeMarkdownTable, splitTableRow } from './table-model';

const FENCE_REGEX = /^(\s*)(`{3,}|~{3,})(.*)$/;
const ATX_HEADING_REGEX = /^(\s*)(#{1,6})(\s+)(.+?)\s*#*$/;
const ATX_NO_SPACE_REGEX = /^(\s*)(#{1,6})([^#\s].*)$/;
const EMPTY_LINK_REGEX = /\[([^\]]+)\]\(\s*\)/g;
const UNSAFE_LINK_REGEX = /\[([^\]]+)\]\(\s*(javascript|vbscript|data):[^)]*\)/gi;

export interface DiagnosticsOptions {
  enableStyleRules?: boolean;
}

/**
 * Pure, browser-native Markdown diagnostics engine (zero Node polyfills).
 * Distinguishes structural errors, warnings, and optional style recommendations,
 * and provides safe 1-click Quick Fixes where deterministic.
 */
export function analyzeMarkdownDiagnostics(
  markdown: string,
  options: DiagnosticsOptions = {},
): MarkdownDiagnosticItem[] {
  const enableStyle = options.enableStyleRules ?? true;
  const lineEnding = markdown.includes('\r\n') ? '\r\n' : '\n';
  const lines = markdown.split(/\r?\n/);
  const diagnostics: MarkdownDiagnosticItem[] = [];

  // Precompute line start offsets for exact CodeMirror ranges
  const lineOffsets: number[] = [];
  let offset = 0;
  for (const line of lines) {
    lineOffsets.push(offset);
    offset += line.length + lineEnding.length;
  }

  let activeFence: { char: string; len: number; startLine: number } | null = null;
  let lastHeadingLevel = 0;
  const seenHeadings = new Map<string, number>();

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const line = lines[i];
    const from = lineOffsets[i];
    const to = from + line.length;

    // 1. Track fenced code blocks
    const fenceMatch = FENCE_REGEX.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[2];
      const info = fenceMatch[3].trim();
      if (!activeFence) {
        activeFence = { char: marker[0], len: marker.length, startLine: lineNum };
        if (enableStyle && !info) {
          diagnostics.push({
            id: `MD040:${lineNum}`,
            ruleId: 'MD040',
            severity: 'info',
            message: 'El bloque de código cercado no especifica un lenguaje (recomendado para resaltado).',
            line: lineNum,
            endLine: lineNum,
            from,
            to,
            fixLabel: 'Añadir lenguaje "text"',
            applyFix: (doc) => replaceLineRange(doc, lineNum, lineNum, `${fenceMatch[1]}${marker}text`),
          });
        }
        continue;
      } else if (marker[0] === activeFence.char && marker.length >= activeFence.len && info === '') {
        activeFence = null;
        continue;
      }
    }

    if (activeFence) {
      continue;
    }

    // 2. Missing space after ATX `#`
    const noSpaceMatch = ATX_NO_SPACE_REGEX.exec(line);
    if (noSpaceMatch) {
      diagnostics.push({
        id: `MD018:${lineNum}`,
        ruleId: 'MD018',
        severity: 'warning',
        message: 'Falta un espacio después de los símbolos "#" del encabezado ATX.',
        line: lineNum,
        endLine: lineNum,
        from,
        to,
        fixLabel: 'Insertar espacio tras "#"',
        applyFix: (doc) =>
          replaceLineRange(doc, lineNum, lineNum, `${noSpaceMatch[1]}${noSpaceMatch[2]} ${noSpaceMatch[3]}`),
      });
    }

    // 3. Valid ATX headings: level skip & duplicate check
    const headingMatch = ATX_HEADING_REGEX.exec(line);
    if (headingMatch) {
      const level = headingMatch[2].length;
      const text = headingMatch[4].trim();
      const normalized = text.toLowerCase();

      if (lastHeadingLevel > 0 && level > lastHeadingLevel + 1) {
        const expectedLevel = lastHeadingLevel + 1;
        diagnostics.push({
          id: `MD001:${lineNum}`,
          ruleId: 'MD001',
          severity: 'warning',
          message: `Salto de nivel de encabezado: de H${lastHeadingLevel} a H${level} (se esperaba H${expectedLevel}).`,
          line: lineNum,
          endLine: lineNum,
          from,
          to,
          fixLabel: `Ajustar a H${expectedLevel}`,
          applyFix: (doc) =>
            replaceLineRange(
              doc,
              lineNum,
              lineNum,
              `${headingMatch[1]}${'#'.repeat(expectedLevel)}${headingMatch[3]}${headingMatch[4]}`,
            ),
        });
      }
      lastHeadingLevel = level;

      const prevLine = seenHeadings.get(normalized);
      if (prevLine !== undefined) {
        diagnostics.push({
          id: `MD024:${lineNum}`,
          ruleId: 'MD024',
          severity: 'warning',
          message: `Encabezado duplicado "${text}" (ya definido en la línea ${prevLine}).`,
          line: lineNum,
          endLine: lineNum,
          from,
          to,
        });
      } else {
        seenHeadings.set(normalized, lineNum);
      }
    }

    // 4. Malformed GFM tables (inconsistent column count)
    if (i + 1 < lines.length && line.includes('|') && isSeparatorRow(lines[i + 1])) {
      const headerCols = splitTableRow(line).length;
      const sepCols = splitTableRow(lines[i + 1]).length;
      let tableEndIdx = i + 1;
      let hasMismatch = headerCols !== sepCols;

      while (tableEndIdx + 1 < lines.length && lines[tableEndIdx + 1].includes('|')) {
        tableEndIdx += 1;
        if (splitTableRow(lines[tableEndIdx]).length !== headerCols) {
          hasMismatch = true;
        }
      }

      if (hasMismatch) {
        const startLine = lineNum;
        const endLine = tableEndIdx + 1;
        diagnostics.push({
          id: `MD056:${startLine}`,
          ruleId: 'MD056',
          severity: 'warning',
          message: `La tabla (líneas ${startLine}–${endLine}) tiene filas con distinta cantidad de columnas.`,
          line: startLine,
          endLine,
          from,
          to: lineOffsets[tableEndIdx] + lines[tableEndIdx].length,
          fixLabel: 'Normalizar y formatear tabla',
          applyFix: (doc) => {
            const parsed = parseMarkdownTableAt(doc, startLine, endLine);
            if (!parsed) {
              return doc;
            }
            return replaceLineRange(doc, startLine, endLine, serializeMarkdownTable(parsed));
          },
        });
      }
    }

    // 5. Empty or unsafe links
    EMPTY_LINK_REGEX.lastIndex = 0;
    let emptyMatch: RegExpExecArray | null;
    while ((emptyMatch = EMPTY_LINK_REGEX.exec(line)) !== null) {
      diagnostics.push({
        id: `MD042:${lineNum}:${emptyMatch.index}`,
        ruleId: 'MD042',
        severity: 'error',
        message: `El enlace "[${emptyMatch[1]}]()" no tiene destino.`,
        line: lineNum,
        endLine: lineNum,
        from: from + emptyMatch.index,
        to: from + emptyMatch.index + emptyMatch[0].length,
      });
    }

    UNSAFE_LINK_REGEX.lastIndex = 0;
    let unsafeMatch: RegExpExecArray | null;
    while ((unsafeMatch = UNSAFE_LINK_REGEX.exec(line)) !== null) {
      const image = unsafeMatch.index > 0 && line[unsafeMatch.index - 1] === '!';
      const destination = unsafeMatch[0].slice(unsafeMatch[0].indexOf('](') + 2, -1).trim();
      if (image && isSafeRasterDataUrl(destination)) continue;
      diagnostics.push({
        id: `MK-SEC01:${lineNum}:${unsafeMatch.index}`,
        ruleId: 'MK-SEC01',
        severity: 'error',
        message: `Protocolo de enlace inseguro bloqueado ("${unsafeMatch[2]}:"). Usa https:, http:, mailto: o #ancla.`,
        line: lineNum,
        endLine: lineNum,
        from: from + unsafeMatch.index,
        to: from + unsafeMatch.index + unsafeMatch[0].length,
      });
    }

    // 6. Optional style: trailing whitespace (ignoring intentional 2-space hard line break)
    if (enableStyle && /[ \t]+$/.test(line) && !/[^ ] {2}$/.test(line)) {
      const trimmed = line.replace(/[ \t]+$/, '');
      diagnostics.push({
        id: `MD009:${lineNum}`,
        ruleId: 'MD009',
        severity: 'info',
        message: 'Espacios innecesarios al final de la línea.',
        line: lineNum,
        endLine: lineNum,
        from: from + trimmed.length,
        to,
        fixLabel: 'Eliminar espacios finales',
        applyFix: (doc) => replaceLineRange(doc, lineNum, lineNum, trimmed),
      });
    }
  }

  // 7. Unclosed fenced code block
  if (activeFence) {
    const startIdx = activeFence.startLine - 1;
    const fenceClose = activeFence.char.repeat(activeFence.len);
    diagnostics.push({
      id: `MK-FENCE:${activeFence.startLine}`,
      ruleId: 'MK-FENCE',
      severity: 'error',
      message: `Bloque de código abierto en la línea ${activeFence.startLine} sin delimitador de cierre (${fenceClose}).`,
      line: activeFence.startLine,
      endLine: lines.length,
      from: lineOffsets[startIdx],
      to: lineOffsets[startIdx] + lines[startIdx].length,
      fixLabel: 'Cerrar bloque al final',
      applyFix: (doc) => `${doc}${doc.endsWith('\n') ? '' : lineEnding}${fenceClose}${lineEnding}`,
    });
  }

  return diagnostics;
}
