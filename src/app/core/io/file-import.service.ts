import { canReadPlatformClipboard, readPlatformClipboardText } from './platform-clipboard';
import { Injectable } from '@angular/core';

export const ALLOWED_IMPORT_EXTENSIONS = ['.md', '.markdown', '.txt'] as const;
export const MAX_DOCUMENT_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB per document

export interface ImportedFilePayload {
  title: string;
  content: string;
  originalFileName: string;
  sizeBytes: number;
}

export interface FileImportError {
  fileName: string;
  reason: string;
}

export interface BatchImportResult {
  imported: ImportedFilePayload[];
  errors: FileImportError[];
}

export function isSupportedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ALLOWED_IMPORT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function stripFileExtension(fileName: string): string {
  return fileName.replace(/\.(md|markdown|txt)$/i, '').trim() || 'Documento importado';
}

export function validateTextPayload(buffer: ArrayBuffer, fileName: string): string {
  if (buffer.byteLength > MAX_DOCUMENT_SIZE_BYTES) {
    const maxMb = (MAX_DOCUMENT_SIZE_BYTES / (1024 * 1024)).toFixed(0);
    throw new Error(`"${fileName}" supera el límite de ${maxMb} MB por documento.`);
  }

  const bytes = new Uint8Array(buffer);
  // Detect binary files by checking for NUL bytes in the first 4 KB
  const sampleLen = Math.min(bytes.length, 4096);
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] === 0) {
      throw new Error(`"${fileName}" parece ser un archivo binario y no texto UTF-8 válido.`);
    }
  }

  const decoder = new TextDecoder('utf-8', { fatal: false });
  let text = decoder.decode(bytes);
  // Strip UTF-8 BOM if present
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }
  return text;
}

@Injectable({ providedIn: 'root' })
export class FileImportService {
  async importFiles(files: FileList | readonly File[]): Promise<BatchImportResult> {
    const fileArray = Array.from(files);
    const imported: ImportedFilePayload[] = [];
    const errors: FileImportError[] = [];

    for (const file of fileArray) {
      if (!isSupportedExtension(file.name)) {
        errors.push({
          fileName: file.name,
          reason: 'Formato no soportado. Usa archivos .md, .markdown o .txt.',
        });
        continue;
      }

      if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
        errors.push({
          fileName: file.name,
          reason: 'El archivo supera el límite máximo permitido de 2 MB.',
        });
        continue;
      }

      try {
        const buffer = await file.arrayBuffer();
        const content = validateTextPayload(buffer, file.name);
        imported.push({
          title: stripFileExtension(file.name),
          content,
          originalFileName: file.name,
          sizeBytes: file.size,
        });
      } catch (err) {
        errors.push({
          fileName: file.name,
          reason: err instanceof Error ? err.message : 'Error al leer el archivo.',
        });
      }
    }

    return { imported, errors };
  }

  async readClipboardMarkdown(): Promise<{ title: string; content: string }> {
    if (!canReadPlatformClipboard()) {
      throw new Error('El navegador no permite leer el portapapeles directamente. Usa Ctrl+V.');
    }

    const content = await readPlatformClipboardText();
    if (!content.trim()) {
      throw new Error('El portapapeles está vacío.');
    }

    if (new Blob([content]).size > MAX_DOCUMENT_SIZE_BYTES) {
      throw new Error('El contenido del portapapeles supera el límite de 2 MB.');
    }

    const headingMatch = /^\s*#\s+(.+)$/m.exec(content);
    const title = headingMatch ? headingMatch[1].trim().slice(0, 80) : 'Documento pegado';

    return { title, content };
  }
}
