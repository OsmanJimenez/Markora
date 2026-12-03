import { describe, expect, it } from 'vitest';
import { buildSafeFileName } from './file-export.service';
import {
  MAX_DOCUMENT_SIZE_BYTES,
  isSupportedExtension,
  stripFileExtension,
  validateTextPayload,
} from './file-import.service';

describe('FileImportService & FileExportService helpers', () => {
  it('accepts only .md, .markdown, and .txt extensions', () => {
    expect(isSupportedExtension('report.md')).toBe(true);
    expect(isSupportedExtension('NOTES.MARKDOWN')).toBe(true);
    expect(isSupportedExtension('review.txt')).toBe(true);
    expect(isSupportedExtension('payload.html')).toBe(false);
    expect(isSupportedExtension('binary.exe')).toBe(false);
  });

  it('strips supported extensions cleanly for document titles', () => {
    expect(stripFileExtension('pr-123-review.md')).toBe('pr-123-review');
    expect(stripFileExtension('notes.markdown')).toBe('notes');
    expect(stripFileExtension('.md')).toBe('Documento importado');
  });

  it('strips UTF-8 BOM and rejects binary NUL bytes or oversized files', () => {
    const bomBytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x23, 0x20, 0x4f, 0x4b]);
    expect(validateTextPayload(bomBytes.buffer, 'bom.md')).toBe('# OK');

    const binaryBytes = new Uint8Array([0x41, 0x00, 0x42]);
    expect(() => validateTextPayload(binaryBytes.buffer, 'bad.md')).toThrow(/binario/i);

    const oversized = new ArrayBuffer(MAX_DOCUMENT_SIZE_BYTES + 1);
    expect(() => validateTextPayload(oversized, 'huge.md')).toThrow(/límite/i);
  });

  it('sanitizes exported filenames and appends .md extension', () => {
    expect(buildSafeFileName('Code Review: PR #42 / API')).toBe('Code-Review-PR-#42-API.md');
    expect(buildSafeFileName('already-valid.md')).toBe('already-valid.md');
    expect(buildSafeFileName('   ')).toBe('markora-documento.md');
  });
});
