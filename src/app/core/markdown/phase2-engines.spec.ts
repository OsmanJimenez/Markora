import { describe, expect, it } from 'vitest';
import { CommandRegistryService } from '../commands/command-registry.service';
import { ClipboardSmartService } from '../io/clipboard-smart.service';
import { analyzeMarkdownDiagnostics } from './diagnostics.engine';
import {
  changeHeadingLevel,
  computeHeadingEndLines,
  deleteBlock,
  duplicateBlock,
  moveHeadingSection,
} from './document-transforms';
import { MarkdownRenderService } from './markdown-render.service';
import {
  findTableRangeAtLine,
  isTsvTabularText,
  parseMarkdownTableAt,
  parseTsvToTable,
  serializeMarkdownTable,
} from './table-model';

describe('Phase 2: Table Model & TSV Converter', () => {
  it('parses escaped pipes, inline code pipes, alignments, and normalizes ragged rows', () => {
    const md = [
      '| Nombre | Expresión | Alineación |',
      '| :--- | :---: | ---: |',
      '| A \\| B | `x | y` | 100 |',
      '| Solo dos | valor |',
    ].join('\n');

    const parsed = parseMarkdownTableAt(md, 1, 4);
    expect(parsed).not.toBeNull();
    expect(parsed!.headers).toEqual(['Nombre', 'Expresión', 'Alineación']);
    expect(parsed!.alignments).toEqual(['left', 'center', 'right']);
    expect(parsed!.rows).toEqual([
      ['A \\| B', '`x | y`', '100'],
      ['Solo dos', 'valor', ''],
    ]);

    const serialized = serializeMarkdownTable(parsed!);
    expect(serialized).toContain(':---');
    expect(serialized).toContain('---:');
    expect(serialized).toContain('A \\| B');
    expect(serialized).toContain('`x | y`');
  });

  it('detects and converts TSV tabular text conservatively', () => {
    expect(isTsvTabularText('Solo una línea\tcon tab')).toBe(false);
    expect(isTsvTabularText('Párrafo normal\nSin tabulaciones')).toBe(false);

    const tsv = 'Servicio\tLatencia\nAPI\t12ms\nWorker\t4ms';
    expect(isTsvTabularText(tsv)).toBe(true);
    const table = parseTsvToTable(tsv);
    expect(table?.headers).toEqual(['Servicio', 'Latencia']);
    expect(table?.rows).toEqual([
      ['API', '12ms'],
      ['Worker', '4ms'],
    ]);
  });

  it('detects table line range when cursor is inside a table in Editor mode', () => {
    const md = '# Título\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\nTexto final';
    expect(findTableRangeAtLine(md, 1)).toBeNull();
    expect(findTableRangeAtLine(md, 3)).toEqual({ startLine: 3, endLine: 5 });
    expect(findTableRangeAtLine(md, 5)).toEqual({ startLine: 3, endLine: 5 });
    expect(findTableRangeAtLine(md, 7)).toBeNull();
  });
});

describe('Phase 2: Document & Section Transforms', () => {
  it('duplicates and deletes blocks cleanly', () => {
    const md = '# Título\n\nPárrafo uno\n\nPárrafo dos';
    const dup = duplicateBlock(md, 3, 3);
    expect(dup).toBe('# Título\n\nPárrafo uno\n\nPárrafo uno\n\nPárrafo dos');

    const del = deleteBlock(dup, 3, 3);
    expect(del).toBe(md);
  });

  it('changes heading level safely and ignores headings inside fenced code blocks', () => {
    const md = '## Sección\n\n```markdown\n## No tocar\n```';
    expect(changeHeadingLevel(md, 1, 1)).toBe('### Sección\n\n```markdown\n## No tocar\n```');
    expect(changeHeadingLevel(md, 4, 1)).toBe(md);
  });

  it('moves an entire heading section along with its subsections', () => {
    const md = [
      '# Doc',
      '## Primera',
      'Texto A',
      '### Sub A',
      'Detalle A',
      '## Segunda',
      'Texto B',
    ].join('\n');

    const headings = computeHeadingEndLines(md, [
      { id: 'doc', text: 'Doc', level: 1, line: 1 },
      { id: 'primera', text: 'Primera', level: 2, line: 2 },
      { id: 'sub-a', text: 'Sub A', level: 3, line: 4 },
      { id: 'segunda', text: 'Segunda', level: 2, line: 6 },
    ]);

    expect(headings[1].endLine).toBe(5);
    expect(headings[3].endLine).toBe(7);

    const moved = moveHeadingSection(md, headings, 3, 'up');
    expect(moved.indexOf('## Segunda')).toBeLessThan(moved.indexOf('## Primera'));
    expect(moved).toContain('### Sub A\nDetalle A');
  });
});

describe('Phase 2: Diagnostics Engine & Quick Fixes', () => {
  it('detects structural issues, style hints, and applies safe quick fixes', () => {
    const md = [
      '# Título',
      '### Salto',
      '## Repetido',
      '## Repetido',
      '```',
      'sin lenguaje',
      '```',
      '[vacío]()',
    ].join('\n');

    const all = analyzeMarkdownDiagnostics(md, { enableStyleRules: true });
    const ruleIds = all.map((d) => d.ruleId);
    expect(ruleIds).toContain('MD001');
    expect(ruleIds).toContain('MD024');
    expect(ruleIds).toContain('MD040');
    expect(ruleIds).toContain('MD042');

    // Quick fix for MD001 adjusts H3 -> H2
    const md001 = all.find((d) => d.ruleId === 'MD001')!;
    expect(md001.applyFix!(md)).toContain('## Salto');

    // Disabling style rules hides MD040 while keeping structural warnings/errors
    const noStyle = analyzeMarkdownDiagnostics(md, { enableStyleRules: false });
    expect(noStyle.map((d) => d.ruleId)).not.toContain('MD040');
    expect(noStyle.map((d) => d.ruleId)).toContain('MD001');
  });

  it('detects unclosed code fence and provides closing quick fix', () => {
    const md = '# Test\n```ts\nconst x = 1;';
    const items = analyzeMarkdownDiagnostics(md);
    const fenceErr = items.find((d) => d.ruleId === 'MK-FENCE');
    expect(fenceErr?.severity).toBe('error');
    expect(fenceErr?.applyFix!(md)).toContain('```\n');
  });
});

describe('Phase 2: Smart Clipboard (HTML -> Markdown & Security)', () => {
  const clipboard = new ClipboardSmartService();

  it('converts rich HTML to GFM Markdown while stripping scripts, iframes, and external images', () => {
    const html = `
      <h2>Resumen</h2>
      <p>Texto con <strong>negrita</strong> y <del>tachado</del>.</p>
      <script>alert('xss')</script>
      <img src="https://evil.invalid/track.png" alt="tracker" />
      <table><tr><th>Col A</th><th>Col B</th></tr><tr><td>1</td><td>2</td></tr></table>
      <a href="javascript:alert(1)">malo</a>
      <a href="https://example.com">bueno</a>
    `;

    const md = clipboard.convertHtmlToMarkdown(html);
    expect(md).toContain('## Resumen');
    expect(md).toContain('**negrita**');
    expect(md).toContain('~~tachado~~');
    expect(md).toContain('| Col A | Col B |');
    expect(md).toContain('[bueno](https://example.com)');
    expect(md).not.toContain('alert(');
    expect(md).not.toContain('evil.invalid');
    expect(md).not.toContain('javascript:');
  });

  it('wraps selected text with safe URLs and rejects unsafe URLs', () => {
    expect(clipboard.wrapSelectionWithUrl('Docs', 'https://angular.dev')).toBe('[Docs](https://angular.dev)');
    expect(clipboard.wrapSelectionWithUrl('Bad', 'javascript:alert(1)')).toBeNull();
  });
});

describe('Phase 2: Command Registry & Advanced Rendering', () => {
  it('registers, filters, and enforces contextual availability of commands', async () => {
    const registry = new CommandRegistryService();
    let ran = false;
    let enabled = false;

    registry.registerAll([
      {
        id: 'test.cmd',
        name: 'Formatear documento',
        description: 'Formatea Markdown',
        category: 'Edición',
        when: () => enabled,
        run: () => {
          ran = true;
        },
      },
    ]);

    expect(registry.search('formatear')).toHaveLength(1);
    expect(await registry.execute('test.cmd')).toBe(false);
    expect(ran).toBe(false);

    enabled = true;
    expect(await registry.execute('test.cmd')).toBe(true);
    expect(ran).toBe(true);
  });

  it('renders footnotes, diff blocks, mermaid containers, and SourceBlockRange list', () => {
    const renderer = new MarkdownRenderService();
    const md = [
      '# Doc',
      '',
      'Texto con nota[^1].',
      '',
      '```diff',
      '- old',
      '+ new',
      '```',
      '',
      '```mermaid',
      'flowchart LR',
      '  A --> B',
      '```',
      '',
      '[^1]: Referencia local.',
    ].join('\n');

    const res = renderer.render(md);
    expect(res.hasMermaid).toBe(true);
    expect(res.html).toContain('data-mermaid-block="true"');
    expect(res.html).toContain('mk-diff-line--add');
    expect(res.html).toContain('mk-diff-line--del');
    expect(res.html).toContain('footnotes');
    expect(res.blocks.some((b) => b.type === 'mermaid')).toBe(true);
    expect(res.blocks.some((b) => b.type === 'heading')).toBe(true);
  });
});
