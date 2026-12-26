// Inline raster attachments are document content, not references to a remote file.
// Keep bounds compatible with the existing 2 MiB Markdown import/export limit.
export const MAX_RASTER_BYTES = 1_200_000;
export const MAX_RASTER_DIMENSION = 4096;
export const MAX_RASTER_PIXELS = 16_000_000;
const MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

interface RasterInfo {
  width: number;
  height: number;
}

function inspectRaster(
  bytes: Uint8Array,
  mime: string,
  totalBytes = bytes.length,
): RasterInfo | null {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (offset: number, length: number) =>
    String.fromCharCode(...bytes.subarray(offset, offset + length));
  if (
    mime === 'image/png' &&
    bytes.length >= 33 &&
    data.getUint32(0) === 0x89504e47 &&
    data.getUint32(4) === 0x0d0a1a0a &&
    data.getUint32(8) === 13 &&
    ascii(12, 4) === 'IHDR'
  ) {
    return { width: data.getUint32(16), height: data.getUint32(20) };
  }
  if (
    mime === 'image/jpeg' &&
    bytes.length >= 12 &&
    data.getUint16(0) === 0xffd8
  ) {
    let offset = 2;
    while (offset + 3 < bytes.length && bytes[offset++] === 0xff) {
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === 0xda || marker === 0xd9 || offset + 2 > bytes.length)
        break;
      const length = data.getUint16(offset);
      if (length < 2 || offset + length > bytes.length) break;
      if (
        [
          0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd,
          0xce, 0xcf,
        ].includes(marker) &&
        length >= 7
      ) {
        return {
          width: data.getUint16(offset + 5),
          height: data.getUint16(offset + 3),
        };
      }
      offset += length;
    }
  }
  if (
    mime === 'image/webp' &&
    bytes.length >= 30 &&
    ascii(0, 4) === 'RIFF' &&
    ascii(8, 4) === 'WEBP' &&
    data.getUint32(4, true) + 8 <= totalBytes
  ) {
    const type = ascii(12, 4);
    if (type === 'VP8X') {
      const u24 = (offset: number) =>
        bytes[offset] + bytes[offset + 1] * 256 + bytes[offset + 2] * 65536;
      // Animated WebP is deliberately excluded from document attachments.
      if (bytes[20] & 2) return null;
      return { width: u24(24) + 1, height: u24(27) + 1 };
    }
    if (type === 'VP8L' && bytes[20] === 0x2f) {
      const packed = data.getUint32(21, true);
      return {
        width: (packed & 0x3fff) + 1,
        height: ((packed >>> 14) & 0x3fff) + 1,
      };
    }
    if (
      type === 'VP8 ' &&
      bytes[23] === 0x9d &&
      bytes[24] === 0x01 &&
      bytes[25] === 0x2a
    ) {
      return {
        width: data.getUint16(26, true) & 0x3fff,
        height: data.getUint16(28, true) & 0x3fff,
      };
    }
  }
  return null;
}

function acceptableDimensions(info: RasterInfo | null): info is RasterInfo {
  return (
    !!info &&
    info.width > 0 &&
    info.height > 0 &&
    info.width <= MAX_RASTER_DIMENSION &&
    info.height <= MAX_RASTER_DIMENSION &&
    info.width * info.height <= MAX_RASTER_PIXELS
  );
}

export function isSafeRasterDataUrl(url: string): boolean {
  // Reject remote/blob URLs, SVG, HTML, parameters, whitespace, escapes and oversized data.
  if (url.length > Math.ceil(MAX_RASTER_BYTES / 3) * 4 + 32) return false;
  const match =
    /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);
  if (!match || match[2].length % 4 !== 0) return false;
  try {
    const padding = match[2].endsWith('==')
      ? 2
      : match[2].endsWith('=')
        ? 1
        : 0;
    const totalBytes = (match[2].length / 4) * 3 - padding;
    if (!totalBytes || totalBytes > MAX_RASTER_BYTES) return false;
    // PNG/WebP headers suffice to validate dimensions. JPEG may have metadata
    // segments before its dimensions, so decode that bounded payload in full.
    const binary = atob(
      match[1] === 'image/jpeg' ? match[2] : match[2].slice(0, 44),
    );
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return acceptableDimensions(inspectRaster(bytes, match[1], totalBytes));
  } catch {
    return false;
  }
}

/** Validate headers and actual browser decoding before placing the raster in Markdown. */
export async function clipboardRasterMarkdown(
  file: Blob,
  alt = 'Imagen pegada',
): Promise<string> {
  if (!MIME_TYPES.has(file.type))
    throw new Error('Formato no soportado. Usa PNG, JPEG o WebP.');
  if (file.size > MAX_RASTER_BYTES)
    throw new Error(
      'La imagen supera 1,2 MB. Reduce su tamaño antes de pegarla.',
    );
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!acceptableDimensions(inspectRaster(bytes, file.type))) {
    throw new Error(
      'Imagen inválida o demasiado grande (máximo 4096 px por lado y 16 MP).',
    );
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      'La imagen está dañada o no se puede decodificar en este navegador.',
    );
  }
  try {
    if (!acceptableDimensions(bitmap))
      throw new Error('La imagen supera el tamaño permitido.');
  } finally {
    bitmap.close();
  }

  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  const label =
    alt
      .trim()
      .replace(/[\r\n]+/g, ' ')
      .slice(0, 160)
      .replace(/[\\\[\]]/g, '\\$&') || 'Imagen pegada';
  return `![${label}](data:${file.type};base64,${btoa(binary)})`;
}
