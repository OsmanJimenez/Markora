import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FileExportService } from './file-export.service';
import { FileImportService } from './file-import.service';
import { NativeDocument } from './native-document.service';
import { readPlatformClipboardText, writePlatformClipboardText } from './platform-clipboard';

vi.mock('./native-document.service', () => ({
  isAndroidApp: () => true,
  NativeDocument: { saveMarkdown: vi.fn(), printDocument: vi.fn() },
}));
vi.mock('./platform-clipboard', () => ({
  canReadPlatformClipboard: () => true,
  readPlatformClipboardText: vi.fn(),
  writePlatformClipboardText: vi.fn(),
}));

describe('native document platform adapter', () => {
  beforeEach(() => vi.clearAllMocks());

  it('preserves Markdown bytes and routes export through the native document picker', async () => {
    vi.mocked(NativeDocument.saveMarkdown).mockResolvedValue({ saved: true });
    const content = '# Documento ágil\n\n![Raster](data:image/png;base64,abc)';
    expect(await new FileExportService().downloadMarkdown('Informe / versión', content)).toBe('Informe-versión.md');
    expect(NativeDocument.saveMarkdown).toHaveBeenCalledWith({ fileName: 'Informe-versión.md', content });
  });

  it('does not claim a save if the picker was cancelled or failed', async () => {
    vi.mocked(NativeDocument.saveMarkdown).mockResolvedValueOnce({ saved: false });
    expect(await new FileExportService().downloadMarkdown('Nota', 'Texto')).toBeNull();
    vi.mocked(NativeDocument.saveMarkdown).mockRejectedValueOnce(new Error('storage'));
    await expect(new FileExportService().downloadMarkdown('Nota', 'Texto')).rejects.toThrow('storage');
  });

  it('uses Android plain clipboard and retains the existing import validation', async () => {
    vi.mocked(readPlatformClipboardText).mockResolvedValueOnce('# Local\n\nContenido');
    expect(await new FileImportService().readClipboardMarkdown()).toEqual({ title: 'Local', content: '# Local\n\nContenido' });
    vi.mocked(readPlatformClipboardText).mockResolvedValueOnce(' ');
    await expect(new FileImportService().readClipboardMarkdown()).rejects.toThrow('vacío');
    const exporter = new FileExportService();
    expect(await exporter.copyRenderedContent('<p>Local</p>', 'Local')).toBe('plain');
    expect(writePlatformClipboardText).toHaveBeenCalledWith('Local');
    await exporter.printDocument('Local');
    expect(NativeDocument.printDocument).toHaveBeenCalledWith({ title: 'Local' });
  });
});
