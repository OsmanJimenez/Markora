# Archetypes Reference — Markora

Todos los arquetipos obligatorios viven en `docs/archetypes/` y reflejan implementaciones reales del repositorio:

1. `01-feature.md` — `src/app/features/workspace/`
2. `02-standalone-component.md` — `src/app/shared/components/split-pane/`
3. `03-signals-store.md` — `src/app/core/state/workspace.store.ts`
4. `04-application-service.md` — `src/app/core/state/theme.service.ts`
5. `05-repository.md` — `src/app/core/persistence/document.repository.ts`
6. `06-database-migration.md` — `src/app/core/persistence/database.service.ts`
7. `07-markdown-renderer-extension.md` — `src/app/core/markdown/markdown-render.service.ts`
8. `08-codemirror-extension.md` — `src/app/features/workspace/components/markdown-editor.component.ts`
9. `09-file-import-export-handler.md` — `src/app/core/io/file-import.service.ts` y `file-export.service.ts`
10. `10-retention-policy.md` — `src/app/core/retention/retention-policy.ts` y `document-retention.service.ts`
11. `11-security.md` — `src/app/core/markdown/html-sanitizer.ts` y CSP en `src/index.html`
12. `12-unit-test.md` — `src/app/core/markdown/markdown.spec.ts`
13. `13-integration-test.md` — `src/app/core/persistence/persistence.spec.ts`
14. `14-e2e-test.md` — `e2e/markora.spec.ts`
15. `15-playground.md` — `src/app/features/playground/playground.component.ts`
16. `16-pwa.md` — `ngsw-config.json`, `public/manifest.webmanifest`, `src/app/core/state/pwa-update.service.ts`
17. `17-github-pages-deployment.md` — `.github/workflows/deploy-pages.yml`
18. `18-adr.md` — `docs/adrs/`
