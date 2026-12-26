import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const baseURL = process.env.MARKORA_CAPTURE_URL ?? 'http://127.0.0.1:4320';
const browser = await chromium.launch({
  ...(process.env.MARKORA_CHROMIUM_PATH ? { executablePath: process.env.MARKORA_CHROMIUM_PATH } : {}),
  headless: true,
});
const markdown = [
  '# Lanzamiento del proyecto', '',
  'Revisión técnica de una versión local. El equipo prepara la entrega y sus pruebas.', '',
  '## Lista de entrega', '',
  '- [x] Revisar documentación',
  '- [x] Validar compilación',
  '- [ ] Probar en un dispositivo', '',
  '## Ruta de publicación', '',
  '```mermaid',
  'flowchart TD',
  'A[Desarrollo] --> B[Pruebas]',
  'B --> C[Revisión]',
  'C --> D[Publicación]',
  '```', '',
  '## Resultados', '',
  '| Área | Estado |', '| --- | --- |', '| Frontend | Revisado |', '| Accesibilidad | Pendiente |', '',
  '## Próxima acción', '', 'Conservar el documento y exportar una copia Markdown.',
].join('\n');
await mkdir('marketing/screenshots', { recursive: true });
try {
  const context = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, colorScheme: 'light' });
  const page = await context.newPage();
  const external = [];
  page.on('request', req => { if (!req.url().startsWith(baseURL) && !/^(data:|blob:)/.test(req.url())) external.push(req.url()); });
  await page.goto(baseURL);
  await page.locator('input[type=file]').setInputFiles({ name: 'lanzamiento.md', mimeType: 'text/markdown', buffer: Buffer.from(markdown) });
  await page.locator('.mk-markdown-body h1').waitFor();
  await page.locator('.mk-mermaid-canvas svg text', { hasText: 'Pruebas' }).waitFor();
  await page.locator('.mk-toast').waitFor({ state: 'hidden' });
  await page.screenshot({ path: 'marketing/screenshots/01-documento.png' });
  await page.locator('.mk-mobile-tab', { hasText: 'Editor' }).click();
  await page.locator('.cm-content').waitFor();
  await page.screenshot({ path: 'marketing/screenshots/02-editor.png' });
  await page.locator('.mk-mobile-tab', { hasText: 'Lectura' }).click();
  await page.getByRole('button', { name: 'Cambiar tema' }).click(); // system -> light
  await page.getByRole('button', { name: 'Cambiar tema' }).click(); // light -> dark
  await page.locator('html[data-atr-theme=dark]').waitFor();
  await page.locator('.mk-mermaid-canvas svg text', { hasText: 'Pruebas' }).waitFor();
  await page.locator('.mk-toast').waitFor({ state: 'hidden' });
  await page.locator('.mk-markdown-body h2', { hasText: 'Ruta de publicación' }).evaluate(node => node.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: 'marketing/screenshots/03-diagrama-oscuro.png' });
  await page.locator('input[type=file]').setInputFiles([
    { name: 'notas-arquitectura.md', mimeType: 'text/markdown', buffer: Buffer.from('# Notas de arquitectura\n\nDecisiones del producto local.') },
    { name: 'criterios-calidad.md', mimeType: 'text/markdown', buffer: Buffer.from('# Criterios de calidad\n\n- [x] Pruebas\n- [ ] Revisión final') },
  ]);
  await page.locator('.mk-toast').waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Mostrar u ocultar libreta lateral' }).click();
  await page.locator('.mk-sidebar').waitFor();
  await page.locator('.mk-sidebar').getByText('criterios-calidad', { exact: true }).waitFor();
  await page.locator('.mk-toast').waitFor({ state: 'hidden' });
  await page.screenshot({ path: 'marketing/screenshots/04-libreta.png' });
  if (external.length) throw new Error('Unexpected external request: ' + external.join(', '));
  for (const name of ['01-documento.png', '02-editor.png', '03-diagrama-oscuro.png', '04-libreta.png']) {
    const bytes = await readFile('marketing/screenshots/' + name);
    console.log(name, createHash('sha256').update(bytes).digest('hex'));
  }
} finally {
  await browser.close();
}
