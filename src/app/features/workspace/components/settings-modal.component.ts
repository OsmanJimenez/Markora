import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { ThemeMode, WorkspaceSettings } from '../../../core/models/markdown-document.model';
import { NotebookBackupService } from '../../../core/persistence/notebook-backup.service';
import { BACKUP_LIMIT,parseNotebookBackup } from '../../../core/persistence/notebook-backup';
import { MarkoraOtaService } from '../../../core/state/ota.service';
import { DatabaseService } from '../../../core/persistence/database.service';

@Component({
  selector: 'mk-settings-modal',
  standalone: true,
  imports: [AtralumeButton, AtralumeIcon, AtralumeIconButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div
        class="mk-settings-backdrop"
        role="presentation"
        (click)="closed.emit()"
        (keydown.escape)="closed.emit()"
      >
        <div
          class="mk-settings-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mk-settings-title"
          (click)="$event.stopPropagation()"
        >
          <div class="mk-settings-head">
            <h2 id="mk-settings-title">Preferencias del espacio de trabajo</h2>
            <button atrIconButton size="small" type="button" aria-label="Cerrar" (click)="closed.emit()">
              <atr-icon name="mk-close" />
            </button>
          </div>

          <div class="mk-settings-body">
            <section class="mk-settings-group">
              <h3>Apariencia, editor y lectura</h3>

              <label class="mk-setting-row">
                <span>Tema</span>
                <select
                  [value]="themeMode()"
                  (change)="themeChange.emit($any($event.target).value)"
                >
                  <option value="system">Sistema</option>
                  <option value="light">Claro</option>
                  <option value="dark">Oscuro</option>
                </select>
              </label>

              <label class="mk-setting-row">
                <span>Tamaño de fuente del editor ({{ settings().fontSize }}px)</span>
                <input
                  type="range"
                  min="12"
                  max="20"
                  step="1"
                  [value]="settings().fontSize"
                  (input)="settingsChange.emit({ fontSize: +$any($event.target).value })"
                />
              </label>

              <label class="mk-setting-row">
                <span>Tamaño de fuente de vista previa ({{ settings().previewFontSize }}px)</span>
                <input
                  type="range"
                  min="13"
                  max="20"
                  step="1"
                  [value]="settings().previewFontSize"
                  (input)="settingsChange.emit({ previewFontSize: +$any($event.target).value })"
                />
              </label>

              <label class="mk-setting-row">
                <span>Ancho de lectura</span>
                <select
                  [value]="settings().readingWidth"
                  (change)="settingsChange.emit({ readingWidth: $any($event.target).value })"
                >
                  <option value="narrow">Compacto (72ch)</option>
                  <option value="standard">Amplio (1280px)</option>
                  <option value="wide">Ancho completo (100%)</option>
                </select>
              </label>

              <label class="mk-setting-check">
                <input
                  type="checkbox"
                  [checked]="settings().wordWrap"
                  (change)="settingsChange.emit({ wordWrap: $any($event.target).checked })"
                />
                <span>Ajuste de línea automático en el editor</span>
              </label>

              <label class="mk-setting-check">
                <input
                  type="checkbox"
                  [checked]="settings().codeBlockWrap"
                  (change)="settingsChange.emit({ codeBlockWrap: $any($event.target).checked })"
                />
                <span>Ajustar líneas largas en bloques de código</span>
              </label>

              <label class="mk-setting-check">
                <input
                  type="checkbox"
                  [checked]="settings().showLineNumbers"
                  (change)="settingsChange.emit({ showLineNumbers: $any($event.target).checked })"
                />
                <span>Mostrar números de línea</span>
              </label>

              <label class="mk-setting-check">
                <input
                  type="checkbox"
                  [checked]="settings().syncScroll"
                  (change)="settingsChange.emit({ syncScroll: $any($event.target).checked })"
                />
                <span>Sincronizar desplazamiento entre editor y vista previa</span>
              </label>

              <label class="mk-setting-check">
                <input
                  type="checkbox"
                  [checked]="settings().showToc"
                  (change)="settingsChange.emit({ showToc: $any($event.target).checked })"
                />
                <span>Mostrar navegador estructural cuando haya encabezados</span>
              </label>

              <label class="mk-setting-check">
                <input
                  type="checkbox"
                  [checked]="settings().enableLintStyleRules"
                  (change)="settingsChange.emit({ enableLintStyleRules: $any($event.target).checked })"
                />
                <span>Mostrar recomendaciones de estilo en diagnósticos Markdown</span>
              </label>

              <div class="mk-settings-actions">
                <button atrButton appearance="outlined" size="small" type="button" (click)="resetLayoutRequested.emit()">
                  Restaurar distribución predeterminada
                </button>
              </div>
            </section>

            <section class="mk-settings-group">
              <h3>Copias de la libreta</h3>
              <p class="mk-settings-note">Conserva documentos originales, identificadores y fechas. Restaurar no amplía los 30 días de retención.</p>
              <button atrButton type="button" [disabled]="backupBusy()" data-qa-backup-export (click)="exportNotebook()">Exportar copia JSON</button>
              <label class="mk-setting-row">Elegir copia <input data-qa-backup-input type="file" accept=".json,application/json" [disabled]="backupBusy()" (change)="previewNotebook($event)" /></label>
              @if(backupPreview(); as preview){
                <p>{{preview.documents.length}} documentos vigentes; {{preview.expired}} vencidos se omitirán. Se rechazarán conflictos sin sobrescribir.</p>
                <button atrButton type="button" [disabled]="backupBusy()" data-qa-backup-restore (click)="restoreNotebook()">Confirmar restauración</button>
                <button atrButton appearance="outlined" type="button" (click)="discardPreview()">Cancelar</button>
              }
              @if(backupMessage()){<p role="status">{{backupMessage()}}</p>}
            </section>
            @if(ota.enabled()){
              <section class="mk-settings-group">
                <h3>Actualizaciones web</h3>
                <p class="mk-settings-note">Versión web: {{ota.webVersion()}} · APK: {{ota.state()?.version || 'No disponible'}}. Solo se descarga el paquete firmado; tus notas permanecen locales.</p>
                @if(ota.state()?.pending){<button atrButton type="button" data-ota-activate [disabled]="ota.busy()" (click)="ota.activate()">Reiniciar y actualizar</button>}
                @else if(ota.offer();as offer){<p>{{offer.version}} · {{(offer.bytes/1048576).toFixed(1)}} MB</p><button atrButton type="button" data-ota-download [disabled]="ota.busy()" (click)="ota.download()">Descargar actualización</button>}
                @else{<button atrButton type="button" data-ota-check [disabled]="ota.busy()" (click)="ota.check()">Buscar actualizaciones</button>}
                <p role="status">{{ota.message()}}</p>
              </section>
            }
            <section class="mk-settings-group">
              <h3>Privacidad y retención local</h3>
              <p class="mk-settings-note">
                Todos los documentos residen exclusivamente en <strong>IndexedDB</strong> de este navegador.
                No existen cuentas, servidores remotos, telemetría ni sincronización externa.
              </p>
              <p class="mk-settings-note">
                Cada documento vence exactamente <strong>30 días</strong> después de su creación o importación
                (la edición no extiende el plazo). Los navegadores no ejecutan limpieza automática mientras
                la aplicación está cerrada; la purga se ejecuta al abrir, recuperar foco y periódicamente.
              </p>

              @if (storageText()) {
                <p class="mk-settings-storage">Uso estimado del origen: {{ storageText() }}</p>
              }

              <div class="mk-settings-actions">
                <button atrButton appearance="outlined" size="small" type="button" (click)="purgeRequested.emit()">
                  Ejecutar limpieza de vencidos ahora
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .mk-settings-backdrop {
      position: fixed;
      inset: 0;
      z-index: 950;
      display: grid;
      place-items: center;
      padding: 1rem;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(2px);
    }

    .mk-settings-dialog {
      width: min(520px, 100%);
      max-height: 86vh;
      overflow-y: auto;
      background: var(--mk-bg-elevated);
      color: var(--mk-text);
      border: 1px solid var(--mk-border);
      border-radius: var(--mk-radius-lg);
      box-shadow: var(--mk-shadow-md);
    }

    .mk-settings-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.9rem 1.2rem;
      border-bottom: 1px solid var(--mk-border);

      h2 {
        margin: 0;
        font-size: 1rem;
        font-weight: 650;
      }
    }

    .mk-settings-body {
      padding: 1rem 1.2rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .mk-settings-group {
      display: flex;
      flex-direction: column;
      gap: 0.6rem;

      h3 {
        margin: 0;
        font-size: 0.78rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--mk-text-subtle);
      }
    }

    .mk-setting-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      font-size: 0.86rem;
    }

    .mk-setting-check {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      font-size: 0.85rem;
      cursor: pointer;

      input[type='checkbox'] {
        accent-color: var(--mk-accent);
        width: 15px;
        height: 15px;
      }
    }

    .mk-settings-note {
      margin: 0;
      font-size: 0.8rem;
      line-height: 1.5;
      color: var(--mk-text-muted);
    }

    .mk-settings-storage {
      margin: 0;
      font-size: 0.78rem;
      font-family: var(--mk-font-mono);
      color: var(--mk-text-subtle);
    }

    .mk-settings-actions {
      display: flex;
      gap: 0.5rem;
      margin-top: 0.2rem;
    }
  `,
})
export class SettingsModalComponent {
  private readonly dbService = inject(DatabaseService);
  private readonly notebook=inject(NotebookBackupService);
  readonly ota=inject(MarkoraOtaService);
  readonly backupBusy=signal(false);
  readonly backupMessage=signal('');
  readonly backupPreview=signal<ReturnType<typeof parseNotebookBackup>|null>(null);
  private backupRaw:string|null=null;
  discardPreview(){this.backupRaw=null;this.backupPreview.set(null);}
  async exportNotebook(){this.backupBusy.set(true);try{this.backupMessage.set(await this.notebook.exportNotebook()?'Copia guardada.':'Exportación cancelada.');}catch(e){this.backupMessage.set(e instanceof Error?e.message:'No se pudo guardar.');}finally{this.backupBusy.set(false);}}
  async previewNotebook(event:Event){const input=event.target as HTMLInputElement;const file=input.files?.[0];input.value='';this.discardPreview();if(!file)return;
   this.backupBusy.set(true);try{if(file.size>BACKUP_LIMIT)throw Error('Copia demasiado grande.');const raw=await file.text();this.backupPreview.set(parseNotebookBackup(raw));this.backupRaw=raw;this.backupMessage.set('Verifica la copia antes de continuar.');}catch(e){this.backupMessage.set(e instanceof Error?e.message:'Copia no válida.');}finally{this.backupBusy.set(false);}}
  async restoreNotebook(){if(!this.backupRaw)return;this.backupBusy.set(true);try{const r=await this.notebook.restore(this.backupRaw);this.backupMessage.set('Restaurados: '+r.imported+'; idénticos: '+r.identical+'; vencidos: '+r.expired);this.discardPreview();}catch(e){this.backupMessage.set(e instanceof Error?e.message:'No se pudo restaurar.');}finally{this.backupBusy.set(false);}}

  readonly open = input<boolean>(false);
  readonly settings = input.required<WorkspaceSettings>();
  readonly themeMode = input<ThemeMode>('system');

  readonly settingsChange = output<Partial<WorkspaceSettings>>();
  readonly themeChange = output<ThemeMode>();
  readonly purgeRequested = output<void>();
  readonly resetLayoutRequested = output<void>();
  readonly closed = output<void>();

  readonly storageText = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (this.open()) {
        void this.loadStorageInfo();
      }
    });
  }

  private async loadStorageInfo(): Promise<void> {
    const info = await this.dbService.estimateStorage();
    if (!info) {
      this.storageText.set(null);
      return;
    }
    const usedKb = (info.usageBytes / 1024).toFixed(1);
    const quotaMb = (info.quotaBytes / (1024 * 1024)).toFixed(0);
    this.storageText.set(`${usedKb} KB usados de ~${quotaMb} MB disponibles`);
  }
}
