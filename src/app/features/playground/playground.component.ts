import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { toggleTaskAtLine } from '../../core/markdown/checklist-transformer';
import { analyzeMarkdownDiagnostics } from '../../core/markdown/diagnostics.engine';
import { replaceLineRange } from '../../core/markdown/document-transforms';
import { MarkdownRenderService } from '../../core/markdown/markdown-render.service';
import { searchDocuments } from '../../core/markdown/search.engine';
import { ParsedMarkdownTable, parseMarkdownTableAt } from '../../core/markdown/table-model';
import { MarkdownDocument } from '../../core/models/markdown-document.model';
import { ThemeService } from '../../core/state/theme.service';
import { SplitPaneComponent } from '../../shared/components/split-pane/split-pane.component';
import { DiagnosticsPanelComponent } from '../workspace/components/diagnostics-panel.component';
import { DiffViewerComponent } from '../workspace/components/diff-viewer.component';
import { MarkdownEditorComponent } from '../workspace/components/markdown-editor.component';
import {
  MarkdownPreviewComponent,
  PreviewBlockActionEvent,
  PreviewTaskToggleEvent,
} from '../workspace/components/markdown-preview.component';
import { TableEditorModalComponent } from '../workspace/components/table-editor-modal.component';
import { TocPanelComponent } from '../workspace/components/toc-panel.component';

type PlaygroundScenario =
  | 'technical'
  | 'mermaid'
  | 'diagnostics'
  | 'diff'
  | 'security-payload'
  | 'long-doc'
  | 'empty'
  | 'error';

const SYNTHETIC_TECHNICAL = `# Especificación Sintética — Markora Fase 2

> [!IMPORTANT]
> Documento 100% sintético en memoria. No lee ni escribe en IndexedDB.

## Matriz de capacidades[^1]

| Capacidad | Módulo | Alineación | Estado |
| :--- | :--- | :---: | ---: |
| Editor visual de tablas | \`table-model.ts\` | Centro | Activo |
| Diagramas Mermaid | \`mermaid-renderer.service.ts\` | Centro | Activo |

## Checklist interactivo

- [ ] Probar doble clic en cualquier bloque para ir al editor
- [x] Validar notas al pie y bloques diff
  - [ ] Verificar sub-tarea anidada

## Bloque Diff

\`\`\`diff
- const mode = 'legacy';
+ const mode = 'local-first';
\`\`\`

## Diagrama de arquitectura

\`\`\`mermaid
flowchart LR
  Editor[CodeMirror 6] --> Source[Markdown]
  Source --> Preview[Vista Previa]
\`\`\`

[^1]: Nota al pie sintética renderizada mediante markdown-it-footnote.
`;

const SYNTHETIC_MERMAID = `# Escenario de Diagramas Mermaid (Válido e Inválido)

## Diagrama de secuencia válido

\`\`\`mermaid
sequenceDiagram
  Usuario->>Editor: Edita Markdown
  Editor->>Preview: Render sanitizado
  Preview-->>Usuario: Vista actualizada
\`\`\`

## Diagrama con error de sintaxis (recuperación controlada)

\`\`\`mermaid
flowchart LR
  A[Inicio] ---> ???[Sintaxis inválida
\`\`\`
`;

const SYNTHETIC_DIAGNOSTICS = `# Documento con diagnósticos Markdown

### Salto de H1 a H3 (MD001)

## Encabezado duplicado

## Encabezado duplicado

\`\`\`
bloque sin lenguaje (MD040)
\`\`\`

| A | B |
| --- | --- |
| solo una celda |

Enlace vacío: [sin destino]()
`;

const SYNTHETIC_SECURITY = `# Prueba de Sanitización (XSS y Privacidad)

Intento de script inline: <script>window.__xss = true;</script>

Intento de iframe: <iframe src="https://ejemplo-externo.invalid/frame"></iframe>

Intento de imagen externa (debe bloquearse sin solicitud de red):
![Logo externo](https://ejemplo-externo.invalid/pixel.png)

Intento de enlace peligroso: [Clic malicioso](javascript:alert(1))

Enlace legítimo: [Documentación segura](https://developer.mozilla.org)
`;

function buildLongSyntheticDoc(): string {
  const sections: string[] = ['# Documento Extenso Sintético (Rendimiento y Scroll Sync)\n'];
  for (let i = 1; i <= 25; i++) {
    sections.push(
      `## Sección ${i}: Módulo ${i}\n\n` +
        `Párrafo sintético de evaluación número ${i} para validar sincronización de desplazamiento.\n\n` +
        `- [ ] Revisar caso borde ${i}.1\n` +
        `- [x] Validar cobertura ${i}.2\n\n` +
        `\`\`\`typescript\nexport const section${i} = { index: ${i}, ok: true };\n\`\`\`\n`,
    );
  }
  return sections.join('\n');
}

@Component({
  selector: 'mk-playground',
  standalone: true,
  imports: [
    AtralumeButton,
    DiagnosticsPanelComponent,
    DiffViewerComponent,
    MarkdownEditorComponent,
    MarkdownPreviewComponent,
    SplitPaneComponent,
    TableEditorModalComponent,
    TocPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mk-pg">
      <header class="mk-pg__header">
        <div class="mk-pg__title-group">
          <span class="mk-pg__badge">PLAYGROUND LOCAL (SIN INDEXEDDB)</span>
          <h1>Validación de capacidades Markora</h1>
        </div>

        <div class="mk-pg__controls">
          <button atrButton [appearance]="scenario() === 'technical' ? 'filled' : 'outlined'" size="small" type="button" (click)="loadScenario('technical')">
            General + Tabla
          </button>
          <button atrButton [appearance]="scenario() === 'mermaid' ? 'filled' : 'outlined'" size="small" type="button" (click)="loadScenario('mermaid')">
            Mermaid (OK/Error)
          </button>
          <button atrButton [appearance]="scenario() === 'diagnostics' ? 'filled' : 'outlined'" size="small" type="button" (click)="loadScenario('diagnostics')">
            Diagnósticos
          </button>
          <button atrButton [appearance]="scenario() === 'diff' ? 'filled' : 'outlined'" size="small" type="button" (click)="loadScenario('diff')">
            Diff
          </button>
          <button atrButton [appearance]="scenario() === 'security-payload' ? 'filled' : 'outlined'" size="small" type="button" (click)="loadScenario('security-payload')">
            Seguridad
          </button>
          <button atrButton [appearance]="scenario() === 'long-doc' ? 'filled' : 'outlined'" size="small" type="button" (click)="loadScenario('long-doc')">
            Doc extenso
          </button>
          <button atrButton [appearance]="scenario() === 'empty' ? 'filled' : 'outlined'" size="small" type="button" (click)="loadScenario('empty')">
            Vacío
          </button>
          <button atrButton [appearance]="scenario() === 'error' ? 'filled' : 'outlined'" size="small" type="button" (click)="loadScenario('error')">
            Error
          </button>
          <button atrButton appearance="text" size="small" type="button" (click)="theme.cycleTheme()">
            Tema: {{ theme.mode() }}
          </button>
        </div>
      </header>

      <div class="mk-pg__search-bar">
        <label for="mk-pg-search">Búsqueda local:</label>
        <input
          id="mk-pg-search"
          type="search"
          placeholder="Buscar en el fixture activo…"
          [value]="searchQuery()"
          (input)="searchQuery.set($any($event.target).value)"
        />
        <span class="mk-pg__search-count">
          {{ searchMatches().length }} coincidencias · {{ diagnostics().length }} diagnósticos
        </span>
      </div>

      <div class="mk-pg__body">
        @switch (scenario()) {
          @case ('empty') {
            <div class="mk-pg__state-box">
              <h2>Estado vacío</h2>
              <p>No hay contenido cargado. El navegador estructural se oculta automáticamente.</p>
            </div>
          }
          @case ('error') {
            <div class="mk-pg__state-box mk-pg__state-box--error" role="alert">
              <h2>Error simulado de cuota de almacenamiento</h2>
              <p>No hay espacio suficiente en IndexedDB. Descarga tus documentos vigentes.</p>
            </div>
          }
          @case ('diff') {
            <mk-diff-viewer
              [originalContent]="originalMarkdown()"
              [currentContent]="markdown()"
              [dark]="theme.resolvedTheme() === 'dark'"
              (contentChange)="markdown.set($event)"
              (restoreRequested)="markdown.set(originalMarkdown())"
              (closed)="loadScenario('technical')"
            />
          }
          @default {
            <div class="mk-pg__main">
              <div class="mk-pg__stage">
                <mk-split-pane [(ratio)]="splitRatio">
                  <mk-markdown-editor
                    mkSplitLeft
                    documentId="playground-synthetic"
                    [content]="markdown()"
                    [dark]="theme.resolvedTheme() === 'dark'"
                    (contentChange)="markdown.set($event)"
                    (tableEditorRequested)="openTableEditor(null)"
                  />
                  <mk-markdown-preview
                    mkSplitRight
                    [html]="rendered().html"
                    [dark]="theme.resolvedTheme() === 'dark'"
                    (taskToggle)="onTaskToggle($event)"
                    (blockAction)="onBlockAction($event)"
                  />
                </mk-split-pane>
                @if (rendered().headings.length > 0) {
                  <mk-toc-panel [headings]="rendered().headings" [editable]="false" />
                }
              </div>

              @if (scenario() === 'diagnostics') {
                <mk-diagnostics-panel
                  [open]="true"
                  [diagnostics]="diagnostics()"
                  (quickFixRequested)="onQuickFix($event)"
                  (closed)="loadScenario('technical')"
                />
              }
            </div>
          }
        }
      </div>

      <mk-table-editor-modal
        [open]="tableModalOpen()"
        [initialTable]="editingTable()"
        (applied)="onTableApplied($event)"
        (cancelled)="tableModalOpen.set(false)"
      />
    </div>
  `,
  styles: `
    :host {
      display: block;
      height: 100dvh;
    }

    .mk-pg {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--mk-bg);
      color: var(--mk-text);
    }

    .mk-pg__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
      padding: 0.7rem 1rem;
      border-bottom: 1px solid var(--mk-border);
      background: var(--mk-bg-elevated);
    }

    .mk-pg__title-group {
      display: flex;
      align-items: center;
      gap: 0.65rem;

      h1 {
        margin: 0;
        font-size: 0.96rem;
        font-weight: 650;
      }
    }

    .mk-pg__badge {
      font-size: 0.7rem;
      font-weight: 700;
      font-family: var(--mk-font-mono);
      padding: 0.18rem 0.5rem;
      border-radius: 4px;
      background: var(--mk-accent-soft);
      color: var(--mk-accent);
    }

    .mk-pg__controls {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
    }

    .mk-pg__search-bar {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.45rem 1rem;
      border-bottom: 1px solid var(--mk-border);
      background: var(--mk-bg-subtle);
      font-size: 0.82rem;

      input {
        padding: 0.3rem 0.6rem;
        border: 1px solid var(--mk-border-strong);
        border-radius: var(--mk-radius-sm);
        background: var(--mk-bg);
        color: var(--mk-text);
        width: 240px;
      }
    }

    .mk-pg__search-count {
      color: var(--mk-text-subtle);
      font-family: var(--mk-font-mono);
      font-size: 0.76rem;
    }

    .mk-pg__body {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      overflow: hidden;
    }

    .mk-pg__main {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .mk-pg__stage {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      overflow: hidden;
    }

    .mk-pg__state-box {
      margin: auto;
      max-width: 480px;
      padding: 1.5rem;
      border: 1px solid var(--mk-border);
      border-radius: var(--mk-radius-md);
      background: var(--mk-bg-elevated);
      text-align: center;
    }

    .mk-pg__state-box--error {
      border-color: var(--mk-danger);
      color: var(--mk-danger);
    }
  `,
})
export class PlaygroundComponent {
  protected readonly theme = inject(ThemeService);
  private readonly renderer = inject(MarkdownRenderService);

  readonly scenario = signal<PlaygroundScenario>('technical');
  readonly splitRatio = signal(50);
  readonly originalMarkdown = signal(SYNTHETIC_TECHNICAL);
  readonly markdown = signal(SYNTHETIC_TECHNICAL);
  readonly searchQuery = signal('');
  readonly tableModalOpen = signal(false);
  readonly editingTable = signal<ParsedMarkdownTable | null>(null);

  readonly rendered = computed(() => this.renderer.render(this.markdown()));
  readonly diagnostics = computed(() => analyzeMarkdownDiagnostics(this.markdown()));

  readonly searchMatches = computed(() => {
    const syntheticDoc: MarkdownDocument = {
      id: 'pg',
      title: 'Fixture sintético',
      content: this.markdown(),
      createdAt: 0,
      updatedAt: 0,
      expiresAt: Number.MAX_SAFE_INTEGER,
    };
    return searchDocuments([syntheticDoc], this.searchQuery());
  });

  loadScenario(next: PlaygroundScenario): void {
    this.scenario.set(next);
    if (next === 'technical') {
      this.originalMarkdown.set(SYNTHETIC_TECHNICAL);
      this.markdown.set(SYNTHETIC_TECHNICAL);
    } else if (next === 'mermaid') {
      this.markdown.set(SYNTHETIC_MERMAID);
    } else if (next === 'diagnostics') {
      this.markdown.set(SYNTHETIC_DIAGNOSTICS);
    } else if (next === 'diff') {
      this.originalMarkdown.set(SYNTHETIC_TECHNICAL);
      this.markdown.set(SYNTHETIC_TECHNICAL.replace('En progreso', 'Completado').replace('Activo', 'Validado'));
    } else if (next === 'security-payload') {
      this.markdown.set(SYNTHETIC_SECURITY);
    } else if (next === 'long-doc') {
      this.markdown.set(buildLongSyntheticDoc());
    }
  }

  onTaskToggle(event: PreviewTaskToggleEvent): void {
    this.markdown.update((md) => toggleTaskAtLine(md, event.line, event.checked));
  }

  onBlockAction(event: PreviewBlockActionEvent): void {
    if (event.type === 'editTable') {
      const parsed = parseMarkdownTableAt(this.markdown(), event.startLine, event.endLine);
      this.openTableEditor(parsed);
    }
  }

  openTableEditor(table: ParsedMarkdownTable | null): void {
    this.editingTable.set(table);
    this.tableModalOpen.set(true);
  }

  onTableApplied(event: { markdown: string; startLine?: number; endLine?: number }): void {
    this.tableModalOpen.set(false);
    if (event.startLine !== undefined && event.endLine !== undefined) {
      this.markdown.update((md) => replaceLineRange(md, event.startLine!, event.endLine!, event.markdown));
    } else {
      this.markdown.update((md) => `${md}\n\n${event.markdown}\n`);
    }
  }

  onQuickFix(item: { applyFix?: (md: string) => string }): void {
    if (item.applyFix) {
      this.markdown.update((md) => item.applyFix!(md));
    }
  }
}
