import { expect, test } from '@playwright/test';

test('installed production PWA reloads saved raster and previously loaded Mermaid without network', async ({
  page,
}) => {
  test.skip(
    !process.env['MARKORA_PRODUCTION_E2E'],
    'Requires installed production service worker; see README.',
  );
  test.setTimeout(90_000);
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);

  const raster =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAICAIAAAB/FOjAAAAAFklEQVR4nGPkSdnCQApgIkn1qAYiAQDKBwE0D0Y7nwAAAABJRU5ErkJggg==';
  const markdown =
    '# Offline\n\n![Captura](' +
    raster +
    ')\n\n```mermaid\nflowchart LR\nA[Local] --> B[Sin red]\n```';
  await page.locator('input[type=file]').setInputFiles({
    name: 'offline.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(markdown),
  });
  await expect(
    page.locator('.mk-mermaid-canvas svg text', { hasText: 'Sin red' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect
    .poll(() =>
      page
        .locator('img.mk-local-image')
        .evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBe(16);
  await expect(page.locator('.mk-statusbar')).toContainText(
    'Guardado localmente',
  );

  await page.context().setOffline(true);
  const response = await page.reload();
  expect(response?.fromServiceWorker()).toBe(true);
  await expect(page.locator('.mk-markdown-body h1')).toHaveText('Offline');
  await expect(
    page.locator('.mk-mermaid-canvas svg text', { hasText: 'Sin red' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect
    .poll(() =>
      page
        .locator('img.mk-local-image')
        .evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBe(16);
  expect(await page.locator('img.mk-local-image').getAttribute('src')).toBe(
    raster,
  );
  await page.screenshot({ path: test.info().outputPath('offline-pwa.png') });
});
