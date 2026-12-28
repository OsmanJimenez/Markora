import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const SYNTHETIC_DOC = `# Especificación Técnica — Módulo Alpha

### Salto de nivel para probar diagnóstico

## Matriz de pruebas

| Componente | Estado |
| --- | --- |
| Parser | Pendiente |

- [ ] Validar límites de entrada
- [x] Revisar tipos estrictos

## Diagrama Mermaid

\`\`\`mermaid
flowchart LR
  A[Entrada] --> B[Salida]
\`\`\`

## Prueba de privacidad

![Imagen bloqueada](https://external-tracker.invalid/pixel.png)

<script>window.__xssTriggered = true;</script>
`;

test.describe('Markora Local Markdown Workspace E2E (Phase 1 + Phase 2)', () => {
  test('full general-purpose workflow: import, mermaid, table editor, diagnostics quick fix, command palette, focus mode, diff, reload, expiry, zero external requests', async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith('http://127.0.0.1:4320') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url);
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Tu espacio de trabajo Markdown/i })).toBeVisible();

    // 1. Import synthetic Markdown file
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'modulo-alpha.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from(SYNTHETIC_DOC, 'utf-8'),
    });

    // Verify split preview renders heading, Mermaid SVG, and blocks external image
    await expect(page.locator('.mk-markdown-body h1')).toHaveText('Especificación Técnica — Módulo Alpha');
    await expect(page.locator('.mk-blocked-media')).toBeVisible();
    await expect(page.locator('.mk-markdown-body img')).toHaveCount(0);
    await expect(page.locator('.mk-mermaid-canvas svg')).toBeVisible({ timeout: 15000 });

    // Confirm script did not execute and ZERO external requests fired
    const xssFlag = await page.evaluate(() => (window as unknown as Record<string, unknown>)['__xssTriggered']);
    expect(xssFlag).toBeUndefined();
    expect(externalRequests).toEqual([]);

    // 2. Toggle interactive checkbox in preview
    const firstCheckbox = page.locator('.mk-markdown-body input[type="checkbox"]').first();
    await expect(firstCheckbox).not.toBeChecked();
    await firstCheckbox.check();
    await expect(firstCheckbox).toBeChecked();
    await expect(page.locator('.mk-statusbar')).toContainText('Checklist: 2/2');

    // 3. Visual Table Editor via contextual block bar
    await page.locator('.mk-markdown-body table').click();
    await page.getByRole('button', { name: 'Editar tabla' }).click();
    await expect(page.getByRole('heading', { name: /^Editar tabla Markdown$/i })).toBeVisible();
    await page.getByLabel('Fila 1, columna 2').fill('Completado');
    await page.getByRole('button', { name: 'Aplicar tabla al Markdown' }).click();
    await expect(page.locator('.mk-markdown-body table')).toContainText('Completado');

    // 4. Diagnostics panel + 1-click Quick Fix (MD001 H3 -> H2)
    await page.locator('.mk-status-btn').click();
    await expect(page.locator('.mk-diag-panel')).toBeVisible();
    await page.getByRole('button', { name: /Ajustar a H2/i }).click();
    await expect(page.locator('.mk-markdown-body h2', { hasText: 'Salto de nivel para probar diagnóstico' })).toBeVisible();

    // 5. Command Palette -> Focus mode & exit
    await page.getByRole('button', { name: 'Paleta de comandos' }).click();
    const cpInput = page.getByLabel('Buscar comando');
    await cpInput.fill('concentración');
    await page.locator('.mk-cp-item').first().click();
    await expect(page.getByRole('button', { name: 'Salir del modo concentración' })).toBeVisible();
    await page.getByRole('button', { name: 'Salir del modo concentración' }).click();

    // 6. Global search across notebook
    await page.getByRole('button', { name: 'Buscar en la libreta' }).click();
    await page.getByPlaceholder(/Buscar hallazgos/i).fill('Completado');
    await expect(page.locator('.mk-search-item')).toHaveCount(1);
    await page.locator('.mk-search-item').first().click();

    // 7. Compare against original copy and restore with explicit confirmation
    await page.getByRole('button', { name: 'Comparar documentos' }).click();
    await expect(page.locator('.mk-diff-title')).toBeVisible();
    await page.getByRole('button', { name: /Restaurar original/i }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Restaurar original' }).click();
    await page.getByRole('button', { name: 'Volver al editor' }).click();
    await expect(page.locator('.mk-statusbar')).toContainText('Checklist: 1/2');

    // 8. Download Markdown
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar Markdown' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('modulo-alpha.md');

    // 9. Reload and confirm persistence in IndexedDB
    await page.reload();
    await expect(page.locator('.mk-markdown-body h1')).toHaveText('Especificación Técnica — Módulo Alpha');

    // 10. Expire document via IndexedDB timestamp & reload -> must be physically purged
    await page.evaluate(async () => {
      const req = indexedDB.open('markora-local-db');
      await new Promise<void>((resolve, reject) => {
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('documents', 'readwrite');
          const store = tx.objectStore('documents');
          const getAll = store.getAll();
          getAll.onsuccess = () => {
            for (const doc of getAll.result) {
              doc.expiresAt = Date.now() - 1000;
              store.put(doc);
            }
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
    });

    await page.reload();
    await expect(page.getByRole('heading', { name: /Tu espacio de trabajo Markdown/i })).toBeVisible();
  });

  test('responsive mobile viewport switches cleanly between Editor and Preview', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('region', { name: 'Bienvenida a Markora' }).getByRole('button', { name: 'Nuevo documento' }).click();

    await expect(page.locator('.mk-mobile-switcher')).toBeVisible();
    await page.locator('.mk-mobile-tab', { hasText: 'Editor' }).click();
    await expect(page.locator('.cm-editor')).toBeVisible();
    await page.locator('.mk-mobile-tab', { hasText: 'Lectura' }).click();
    await expect(page.locator('.mk-markdown-body')).toBeVisible();
  });
});

test('local notebook backup preserves exact metadata and does not expose OTA in web', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type="file"][accept*="markdown"]').setInputFiles({
    name: 'qa-backup.md', mimeType: 'text/markdown', buffer: Buffer.from('# Copia QA\nOriginal local'),
  });
  await expect(page.locator('.mk-markdown-body h1')).toHaveText('Copia QA');
  await page.getByRole('button', { name: 'Preferencias', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Copias de la libreta' })).toBeVisible();
  await expect(page.locator('[data-ota-check]')).toHaveCount(0);
  const pending = page.waitForEvent('download');
  await page.locator('[data-qa-backup-export]').click();
  const download = await pending;
  const filepath = await download.path();
  if (!filepath) throw Error('Missing actual notebook download');
  const backup = JSON.parse(await readFile(filepath, 'utf-8'));
  expect(backup.format).toBe('markora-notebook');
  expect(backup.documents).toHaveLength(1);
  const row = backup.documents[0];
  expect(row.originalContent).toBe('# Copia QA\nOriginal local');
  expect(row.expiresAt - row.createdAt).toBe(30 * 86400000);
  await page.locator('[data-qa-backup-input]').setInputFiles({
    name: 'same.markora.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.locator('[data-qa-backup-restore]')).toBeVisible();
  await page.locator('[data-qa-backup-restore]').click();
  await expect(page.getByRole('status').filter({ hasText: 'Restaurados: 0; idénticos: 1; vencidos: 0' })).toBeVisible();
  const after = await page.evaluate(async () => new Promise<unknown[]>((resolve,reject) => {
    const req=indexedDB.open('markora-local-db');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      const tx=db.transaction('documents','readonly');
      const rows=tx.objectStore('documents').getAll();
      rows.onsuccess=()=>resolve(rows.result);
      rows.onerror=()=>reject(rows.error);
      tx.oncomplete=()=>db.close();
    };
  }));
  expect(after).toEqual(backup.documents);
});
