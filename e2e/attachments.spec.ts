import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const diagram = (source: string) => ['```mermaid', source, '```'].join('\n');

test('Mermaid preserves SVG text labels, accepts pasted source, and rejects unsafe config/media', async ({
  page,
}) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (
      !request.url().startsWith('http://127.0.0.1:4320') &&
      !request.url().startsWith('data:')
    )
      external.push(request.url());
  });
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'diagramas.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(
      [
        '# Diagramas',
        diagram('flowchart LR\n A[Entrada] --> B[Salida]'),
        diagram('sequenceDiagram\n Alice->>Bob: Hola'),
        diagram('stateDiagram-v2\n [*] --> Running\n Running --> Stopped'),
        diagram('classDiagram\n Animal <|-- Dog'),
        diagram('pie\n title Proporción\n "A": 40\n "B": 60'),
        diagram('xychart-beta\n title "Ventas"\n x-axis [Enero, Febrero]\n y-axis "Unidades" 0 --> 10\n bar [3, 7]'),
        diagram(
          '---\nconfig:\n  securityLevel: loose\n---\nflowchart LR\n A --> B',
        ),
        diagram(
          'flowchart LR\n A@{ img: "https://tracker.invalid/diagram.png", label: "No" }',
        ),
        '',
      ].join('\n\n'),
    ),
  });
  const canvases = page.locator('.mk-mermaid-canvas');
  await expect(
    canvases.nth(0).locator('svg text', { hasText: 'Entrada' }),
  ).toBeVisible();
  await expect(
    canvases.nth(0).locator('svg text', { hasText: 'Salida' }),
  ).toBeVisible();
  await expect(
    canvases.nth(1).locator('svg text', { hasText: 'Hola' }),
  ).toBeVisible();
  await expect(
    canvases.nth(2).locator('svg text', { hasText: 'Running' }),
  ).toBeVisible();
  await expect(
    canvases.nth(3).locator('svg text', { hasText: 'Dog' }),
  ).toBeVisible();
  await expect(canvases.nth(4).locator('svg text', { hasText: 'Proporción' })).toBeVisible();
  await expect(canvases.nth(5).locator('svg text', { hasText: 'Ventas' })).toBeVisible();
  await expect(canvases.nth(6)).toHaveClass(/is-error/);
  await expect(canvases.nth(7)).toContainText('recursos externos');
  expect(external).toEqual([]);
  await expect(page.locator('.mk-mermaid-canvas foreignObject')).toHaveCount(0);
  await page.locator('[data-mermaid-toggle]').first().click();
  await expect(page.locator('.mk-mermaid-source').first()).toContainText(
    'A[Entrada] --> B[Salida]',
  );
  await page.locator('[data-mermaid-toggle]').first().click();

  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Control+End');
  await editor.evaluate((node) => {
    const transfer = new DataTransfer();
    transfer.setData('text/plain', 'flowchart TD\n X[Pegar] --> Y[Diagrama]');
    node.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: transfer,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(
    page
      .locator('.mk-mermaid-canvas')
      .last()
      .locator('svg text', { hasText: 'Pegar' }),
  ).toBeVisible();
  await expect(page.locator('.mk-statusbar')).toContainText(
    'Guardado localmente',
  );
  await page.reload();
  await expect(
    page
      .locator('.mk-mermaid-canvas')
      .last()
      .locator('svg text', { hasText: 'Diagrama' }),
  ).toBeVisible();
  expect(external).toEqual([]);
});

test('local clipboard PNG/JPEG/WebP survive undo, reload, offline preview, export and import; remote media stays blocked', async ({
  page,
}) => {
  const invalidRequests: string[] = [];
  page.on('request', (request) => {
    if (/tracker\.invalid|\/unexpected-image\.png/.test(request.url()))
      invalidRequests.push(request.url());
  });
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'capturas.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(
      '# Capturas\n\n![Externa](https://tracker.invalid/pixel.png)\n\n![Mismo origen](/unexpected-image.png)\n\n',
    ),
  });
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Control+End');

  // Real pixels and file decoding in Chromium. DataTransfer reproduces browser
  // ClipboardEvent image files, including formats the OS does not expose on headless.
  const pasteRaster = async (mime: string) => {
    await editor.evaluate(async (node, type) => {
      const canvas = document.createElement('canvas');
      canvas.width = 120;
      canvas.height = 64;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#0c64b4';
      ctx.fillRect(0, 0, 120, 64);
      ctx.fillStyle = '#f4c27b';
      ctx.fillRect(12, 12, 40, 40);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (result) => (result ? resolve(result) : reject(new Error('canvas'))),
          type,
        ),
      );
      if (blob.type !== type)
        throw new Error('Unsupported test format: ' + blob.type);
      const transfer = new DataTransfer();
      transfer.items.add(new File([blob], 'synthetic', { type }));
      node.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData: transfer,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, mime);
  };
  const images = page.locator('.mk-markdown-body img.mk-local-image');
  await pasteRaster('image/png');
  await expect(images).toHaveCount(1);
  await expect
    .poll(() =>
      images.first().evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBe(120);
  await page.keyboard.press('Control+z');
  await expect(images).toHaveCount(0);
  await page.keyboard.press('Control+Shift+z');
  await expect(images).toHaveCount(1);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await pasteRaster('image/jpeg');
  await expect(images).toHaveCount(2);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await pasteRaster('image/webp');
  await expect(images).toHaveCount(3);
  await expect
    .poll(() =>
      images.evaluateAll((nodes) =>
        nodes.map((img) => (img as HTMLImageElement).naturalWidth),
      ),
    )
    .toEqual([120, 120, 120]);
  await expect(page.locator('.mk-blocked-media')).toHaveCount(2);
  expect(invalidRequests).toEqual([]);

  await expect(page.locator('.mk-statusbar')).toContainText(
    'Guardado localmente',
  );
  const urls = await images.evaluateAll((nodes) =>
    nodes.map((img) => img.getAttribute('src')),
  );
  await page.reload();
  await expect(images).toHaveCount(3);
  expect(
    await images.evaluateAll((nodes) =>
      nodes.map((img) => img.getAttribute('src')),
    ),
  ).toEqual(urls);

  // Once the application is open, raster attachment rendering doesn't need network.
  await page.context().setOffline(true);
  await expect
    .poll(() =>
      images.evaluateAll((nodes) =>
        nodes.map((img) => (img as HTMLImageElement).naturalHeight),
      ),
    )
    .toEqual([64, 64, 64]);
  await page.context().setOffline(false);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.mk-mobile-tab', { hasText: 'Lectura' }).click();
  await expect(images.first()).toBeVisible();
  expect(
    await images.first().evaluate((node) => node.getBoundingClientRect().width),
  ).toBeLessThan(390);
  await page.screenshot({
    path: test.info().outputPath('mobile-attachments.png'),
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar Markdown' }).click();
  const download = await downloadEvent;
  const exported = await readFile((await download.path())!, 'utf8');
  expect(exported).toContain('data:image/png;base64,');
  expect(exported).toContain('data:image/jpeg;base64,');
  expect(exported).toContain('data:image/webp;base64,');
  await page.locator('input[type=file]').setInputFiles({
    name: 'reimportado.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(exported),
  });
  await expect(images).toHaveCount(3);
  expect(
    await images.evaluateAll((nodes) =>
      nodes.map((img) => img.getAttribute('src')),
    ),
  ).toEqual(urls);
  expect(invalidRequests).toEqual([]);
});

test('invalid clipboard images are rejected without changing the document', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'rechazos.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('# Conservar\n\nTexto intacto.\n'),
  });
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Control+End');
  const attempt = async (mime: string, size: number) => {
    await editor.evaluate(
      (node, { type, bytes }) => {
        const transfer = new DataTransfer();
        transfer.items.add(
          new File([new Uint8Array(bytes)], 'invalid', { type }),
        );
        node.dispatchEvent(
          new ClipboardEvent('paste', {
            clipboardData: transfer,
            bubbles: true,
            cancelable: true,
          }),
        );
      },
      { type: mime, bytes: size },
    );
  };
  await attempt('image/svg+xml', 24);
  await expect(page.locator('.mk-toast')).toContainText('Formato no soportado');
  await attempt('image/png', 1_200_001);
  await expect(page.locator('.mk-toast')).toContainText('supera 1,2 MB');
  await attempt('image/png', 40);
  await expect(page.locator('.mk-toast')).toContainText('Imagen inválida');
  await expect(page.locator('.mk-markdown-body img')).toHaveCount(0);
  await expect(page.locator('.mk-markdown-body p')).toHaveText(
    'Texto intacto.',
  );
  await expect(page.locator('.mk-statusbar')).toContainText(
    'Guardado localmente',
  );
  await page.reload();
  await expect(page.locator('.mk-markdown-body p')).toHaveText(
    'Texto intacto.',
  );
});

test('native Chromium clipboard PNG paste uses selected text as alt', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'portapapeles.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('Descripción de la captura'),
  });
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+a');
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 16;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#196bb6';
    ctx.fillRect(0, 0, 32, 16);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) => (value ? resolve(value) : reject(new Error('canvas'))),
        'image/png',
      ),
    );
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  });
  await page.keyboard.press('Control+v');
  await expect(page.locator('img.mk-local-image')).toHaveAttribute(
    'alt',
    'Descripción de la captura',
  );
  await expect
    .poll(() =>
      page
        .locator('img.mk-local-image')
        .evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBe(32);
});

test('paste respects the portable 2 MiB limit atomically', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'limite.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('# Límite\n\n'),
  });
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Control+End');
  const pasteLarge = () =>
    editor.evaluate(async (node) => {
      const canvas = document.createElement('canvas');
      canvas.width = 560;
      canvas.height = 560;
      const ctx = canvas.getContext('2d')!;
      const pixels = ctx.createImageData(560, 560);
      let seed = 0x12345678;
      for (let i = 0; i < pixels.data.length; i += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        pixels.data[i] = seed >>> 24;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        pixels.data[i + 1] = seed >>> 24;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        pixels.data[i + 2] = seed >>> 24;
        pixels.data[i + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (value) => (value ? resolve(value) : reject(new Error('canvas'))),
          'image/png',
        ),
      );
      if (blob.size < 800_000 || blob.size > 1_200_000)
        throw new Error('Unexpected synthetic PNG size: ' + blob.size);
      const transfer = new DataTransfer();
      transfer.items.add(new File([blob], 'large.png', { type: 'image/png' }));
      node.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData: transfer,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
  await pasteLarge();
  const images = page.locator('img.mk-local-image');
  await expect(images).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('.mk-statusbar')).toContainText(
    'Guardado localmente',
  );
  const originalSrc = await images.first().getAttribute('src');
  await pasteLarge();
  await expect(page.locator('.mk-toast')).toContainText('supera 2 MB', {
    timeout: 20_000,
  });
  await expect(images).toHaveCount(1);
  expect(await images.first().getAttribute('src')).toBe(originalSrc);
});
