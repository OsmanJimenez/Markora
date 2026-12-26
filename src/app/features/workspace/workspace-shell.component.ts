import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { AtralumeButton } from '@osmanjimenez/atralume/button';
import { AtralumeContentSwitcher } from '@osmanjimenez/atralume/content-switcher';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';
import { AtralumeIconButton } from '@osmanjimenez/atralume/icon-button';
import { App } from '@capacitor/app';
import { SystemBars, SystemBarsStyle, type PluginListenerHandle } from '@capacitor/core';
import { canReadPlatformClipboard, readPlatformClipboardText } from '../../core/io/platform-clipboard';
import { isAndroidApp } from '../../core/io/native-document.service';
import { CommandRegistryService } from '../../core/commands/command-registry.service';
import { ClipboardSmartService } from '../../core/io/clipboard-smart.service';
import { FileExportService } from '../../core/io/file-export.service';
import { FileImportService } from '../../core/io/file-import.service';
import {
  changeHeadingLevel,
  deleteBlock,
  deleteHeadingSection,
  duplicateBlock,
  extractSectionMarkdown,
  getLineCharRange,
  moveBlockRelative,
  moveHeadingSection,
  replaceLineRange,
} from '../../core/markdown/document-transforms';
import { MarkdownFormatterService } from '../../core/markdown/formatter.service';
import {
  ParsedMarkdownTable,
  findTableRangeAtLine,
  parseMarkdownTableAt,
} from '../../core/markdown/table-model';
import {
  DocumentHeading,
  MarkdownDiagnosticItem,
  MarkdownDocument,
  SearchMatch,
  ThemeMode,
  ViewMode,
  WorkspaceSettings,
} from '../../core/models/markdown-document.model';
import { getDaysRemaining, isExpiringSoon } from '../../core/retention/retention-policy';
import { PwaUpdateService } from '../../core/state/pwa-update.service';
import { ThemeService } from '../../core/state/theme.service';
import { WorkspaceStore } from '../../core/state/workspace.store';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { SplitPaneComponent } from '../../shared/components/split-pane/split-pane.component';
import { CommandPaletteModalComponent } from './components/command-palette-modal.component';
import { DiagnosticsPanelComponent } from './components/diagnostics-panel.component';
import { DiffViewerComponent } from './components/diff-viewer.component';
import { GlobalSearchModalComponent } from './components/global-search-modal.component';
import {
  MarkdownEditorComponent,
  SmartPasteOffer,
} from './components/markdown-editor.component';
import {
  MarkdownPreviewComponent,
  PreviewBlockActionEvent,
  PreviewTaskToggleEvent,
} from './components/markdown-preview.component';
import { NotebookSidebarComponent } from './components/notebook-sidebar.component';
import { SettingsModalComponent } from './components/settings-modal.component';
import { TableEditorModalComponent } from './components/table-editor-modal.component';
import { OutlineSectionAction, TocPanelComponent } from './components/toc-panel.component';

const VIEW_MODES: readonly ViewMode[] = ['editor', 'split', 'preview'];

@Component({
  selector: 'mk-workspace-shell',
  standalone: true,
  imports: [
    AtralumeButton,
    AtralumeContentSwitcher,
    AtralumeIcon,
    AtralumeIconButton,
    CommandPaletteModalComponent,
    ConfirmDialogComponent,
    DiagnosticsPanelComponent,
    DiffViewerComponent,
    GlobalSearchModalComponent,
    MarkdownEditorComponent,
    MarkdownPreviewComponent,
    NotebookSidebarComponent,
    SettingsModalComponent,
    SplitPaneComponent,
    TableEditorModalComponent,
    TocPanelComponent,
  ],
  templateUrl: './workspace-shell.component.html',
  styleUrl: './workspace-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:keydown)': 'onGlobalKeyDown($event)',
    '(dragover)': 'onDragOver($event)',
    '(dragleave)': 'onDragLeave($event)',
    '(drop)': 'onDrop($event)',
  },
})
export class WorkspaceShellComponent implements OnInit {
  protected readonly store = inject(WorkspaceStore);
  protected readonly theme = inject(ThemeService);
  protected readonly currentYear = new Date().getFullYear();
  protected readonly pwa = inject(PwaUpdateService);
  private readonly importer = inject(FileImportService);
  private readonly exporter = inject(FileExportService);
  private readonly smartClipboard = inject(ClipboardSmartService);
  private readonly formatter = inject(MarkdownFormatterService);
  private readonly commands = inject(CommandRegistryService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');
  private readonly editorComp = viewChild<MarkdownEditorComponent>('editorComp');
  private readonly previewComp = viewChild<MarkdownPreviewComponent>('previewComp');

  readonly splitRatio = signal(50);
  readonly isMobile = signal(false);
  readonly isDraggingFiles = signal(false);
  readonly searchOpen = signal(false);
  readonly paletteOpen = signal(false);
  readonly settingsOpen = signal(false);
  readonly diagnosticsOpen = signal(false);
  readonly copyMenuOpen = signal(false);
  readonly tableEditorOpen = signal(false);
  readonly editingTable = signal<ParsedMarkdownTable | null>(null);
  readonly smartPasteOffer = signal<SmartPasteOffer | null>(null);
  readonly pendingDeleteDoc = signal<MarkdownDocument | null>(null);
  readonly pendingDeleteSection = signal<DocumentHeading | null>(null);
  readonly confirmRestoreOpen = signal(false);
  readonly activeCursorLine = signal<number>(1);
  readonly toastMessage = signal<string | null>(null);

  private readonly nativeThemeSync = effect(() => {
    const theme = this.theme.resolvedTheme();
    if (isAndroidApp()) void SystemBars.setStyle({
      style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
    }).catch(() => undefined);
  });
  private nativeBackBusy = false;

  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private dragDepth = 0;

  readonly focusMode = computed<boolean>(() => this.store.settings().focusMode);

  readonly effectiveViewMode = computed<ViewMode>(() => {
    const mode = this.store.viewMode();
    if (this.isMobile() && mode === 'split') {
      return 'preview';
    }
    return mode;
  });

  readonly viewModeIndex = computed<number>(() => {
    const idx = VIEW_MODES.indexOf(this.store.viewMode());
    return idx >= 0 ? idx : 1;
  });

  readonly activeHeadingId = computed<string | null>(() => {
    const line = this.activeCursorLine();
    const headings = this.store.rendered().headings;
    let active: string | null = null;
    for (const h of headings) {
      if (h.line <= line) {
        active = h.id;
      } else {
        break;
      }
    }
    return active;
  });

  readonly activeDocExpiringSoon = computed<boolean>(() => {
    const doc = this.store.activeDocument();
    return doc !== null && isExpiringSoon(doc);
  });

  readonly activeDocDaysLeft = computed<number>(() => {
    const doc = this.store.activeDocument();
    return doc ? getDaysRemaining(doc) : 0;
  });

  readonly showTocPanel = computed<boolean>(() => {
    return (
      !this.focusMode() &&
      !this.isMobile() &&
      !this.store.compareMode() &&
      this.store.settings().showToc &&
      this.store.rendered().headings.length > 0
    );
  });

  readonly diagnosticCounts = computed(() => {
    const list = this.store.diagnostics();
    return {
      total: list.length,
      errors: list.filter((d) => d.severity === 'error').length,
      warnings: list.filter((d) => d.severity === 'warning').length,
    };
  });

  readonly wordCount = computed<number>(() => {
    const text = this.store.activeDocument()?.content.trim() ?? '';
    return text ? text.split(/\s+/).length : 0;
  });

  readonly lineCount = computed<number>(() => {
    const text = this.store.activeDocument()?.content ?? '';
    return text ? text.split(/\r?\n/).length : 0;
  });

  readonly themeIconName = computed<string>(() => {
    const mode = this.theme.mode();
    if (mode === 'light') {
      return 'mk-sun';
    }
    if (mode === 'dark') {
      return 'mk-moon';
    }
    return 'mk-monitor';
  });

  readonly saveStatusLabel = computed<string>(() => {
    switch (this.store.saveStatus()) {
      case 'saved':
        return 'Guardado localmente';
      case 'saving':
        return 'Guardando…';
      case 'unsaved':
        return 'Cambios pendientes';
      case 'error':
        return 'Error al guardar';
    }
  });

  ngOnInit(): void {
    this.splitRatio.set(this.store.settings().splitRatio ?? 50);
    void this.store.initialize();
    const unregister = this.registerWorkspaceCommands();
    this.destroyRef.onDestroy(unregister);
    if (isAndroidApp()) {
      document.documentElement.dataset['nativeAndroid'] = 'true';
      this.registerAndroidNavigation();
    }

    if (typeof window !== 'undefined') {
      const mq = window.matchMedia('(max-width: 900px)');
      this.isMobile.set(mq.matches);
      if (mq.matches) {
        this.store.sidebarOpen.set(false);
      }
      const onChange = (e: MediaQueryListEvent) => {
        this.isMobile.set(e.matches);
        if (e.matches) {
          this.store.sidebarOpen.set(false);
        }
      };
      mq.addEventListener('change', onChange);
      this.destroyRef.onDestroy(() => {
        mq.removeEventListener('change', onChange);
        if (this.toastTimer !== null) {
          clearTimeout(this.toastTimer);
        }
      });
    }
  }

  private registerAndroidNavigation(): void {
    let destroyed = false;
    const handles: PluginListenerHandle[] = [];
    const register = (listener: Promise<PluginListenerHandle>) => {
      void listener.then(handle => {
        if (destroyed) void handle.remove();
        else handles.push(handle);
      }).catch(() => this.showToast('No se pudo activar la navegación de Android.'));
    };
    register(App.addListener('backButton', () => void this.handleAndroidBack()));
    register(App.addListener('appStateChange', state => {
      if (!state.isActive) void this.store.flushPendingSave();
    }));
    this.destroyRef.onDestroy(() => {
      destroyed = true;
      for (const handle of handles) void handle.remove();
    });
  }

  private async handleAndroidBack(): Promise<void> {
    if (this.nativeBackBusy) return;
    this.nativeBackBusy = true;
    try {
      // Android dismisses the IME before delivering back to the Activity.
      // Close overlay layers first, without deleting or replacing document content.
      const preview = this.previewComp();
      if (preview?.zoomedMermaidSvg()) { preview.zoomedMermaidSvg.set(null); return; }
      if (this.pendingDeleteDoc()) { this.pendingDeleteDoc.set(null); return; }
      if (this.pendingDeleteSection()) { this.pendingDeleteSection.set(null); return; }
      const layers = [
        this.confirmRestoreOpen, this.tableEditorOpen, this.settingsOpen,
        this.paletteOpen, this.searchOpen, this.diagnosticsOpen, this.copyMenuOpen,
      ];
      for (const layer of layers) {
        if (layer()) { layer.set(false); return; }
      }
      if (preview?.activeBlock()) { preview.clearActiveBlock(); return; }
      if (this.focusMode()) { this.toggleFocusMode(false); return; }
      if (this.store.compareMode()) { this.store.compareMode.set(false); return; }
      if (this.store.sidebarOpen() && this.isMobile()) { this.store.sidebarOpen.set(false); return; }
      if (this.store.viewMode() === 'editor' && this.isMobile()) {
        await this.store.flushPendingSave();
        this.store.setViewMode('preview');
        return;
      }
      await this.store.flushPendingSave();
      if (this.store.saveStatus() !== 'saved') {
        this.showToast('Hay cambios sin guardar. Exporta una copia antes de salir.');
        return;
      }
      // The workspace is the root view; minimize instead of terminating the app.
      await App.minimizeApp();
    } catch {
      this.showToast('No se pudo completar la navegación de Android.');
    } finally {
      this.nativeBackBusy = false;
    }
  }

  onGlobalKeyDown(event: KeyboardEvent): void {
    const mod = event.ctrlKey || event.metaKey;
    if ((mod && event.shiftKey && event.key.toLowerCase() === 'p') || event.key === 'F1') {
      event.preventDefault();
      this.paletteOpen.update((v) => !v);
    } else if (mod && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.searchOpen.update((v) => !v);
    } else if (mod && event.key.toLowerCase() === 's') {
      event.preventDefault();
      void this.store.flushPendingSave().then(() => {
        this.showToast('Guardado en IndexedDB');
      });
    } else if (mod && event.key === '\\') {
      event.preventDefault();
      this.store.toggleSidebar();
    } else if (event.key === 'Escape' && this.focusMode()) {
      this.toggleFocusMode(false);
    }
  }

  onSplitRatioChange(ratio: number): void {
    this.splitRatio.set(ratio);
    this.store.updateSettings({ splitRatio: Math.round(ratio) });
  }

  onViewModeIndexChange(index: number): void {
    const next = VIEW_MODES[index] ?? 'split';
    this.store.setViewMode(next);
  }

  onMobileViewToggle(mode: 'editor' | 'preview'): void {
    this.store.setViewMode(mode);
  }

  toggleFocusMode(force?: boolean): void {
    const next = force !== undefined ? force : !this.focusMode();
    this.store.updateSettings({ focusMode: next });
    if (next) {
      this.showToast('Modo concentración activado (Esc para salir)');
    }
  }

  onCycleTheme(): void {
    const next = this.theme.cycleTheme();
    const label = next === 'light' ? 'Claro' : next === 'dark' ? 'Oscuro' : 'Sistema';
    this.showToast(`Tema: ${label}`);
  }

  onThemeChange(mode: ThemeMode): void {
    this.theme.setTheme(mode);
  }

  onSettingsChange(partial: Partial<WorkspaceSettings>): void {
    this.store.updateSettings(partial);
  }

  onResetLayout(): void {
    this.store.resetLayout();
    this.splitRatio.set(50);
    this.diagnosticsOpen.set(false);
    this.showToast('Distribución restaurada a valores predeterminados');
  }

  async onCreateFromTemplate(templateId: string): Promise<void> {
    try {
      await this.store.createFromTemplate(templateId);
      this.store.storageError.set(null);
      if (this.isMobile()) {
        this.store.sidebarOpen.set(false);
      }
      this.showToast('Documento creado en tu espacio local');
    } catch (error) {
      // A storage failure must leave the current view intact and give the user
      // a recoverable message, rather than surface an uncaught browser error.
      const reason = error instanceof Error ? error.name : 'Error';
      this.store.storageError.set(`No se pudo crear el documento local (${reason}). Inténtalo de nuevo.`);
      this.showToast('No se pudo crear el documento. Tus documentos anteriores no se modificaron.');
    }
  }

  async onSelectDocument(id: string): Promise<void> {
    await this.store.selectDocument(id);
    this.smartPasteOffer.set(null);
    if (this.isMobile()) {
      this.store.sidebarOpen.set(false);
    }
  }

  triggerFileImport(): void {
    this.fileInput()?.nativeElement.click();
  }

  async onFileSelected(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const files = inputEl.files;
    if (!files || files.length === 0) {
      return;
    }
    await this.processImportedFiles(files);
    inputEl.value = '';
  }

  async onPasteMarkdown(): Promise<void> {
    try {
      const { title, content } = await this.importer.readClipboardMarkdown();
      await this.store.createImportedDocument(title, content);
      this.showToast(`Documento creado desde el portapapeles: "${title}"`);
    } catch (err) {
      this.showToast(err instanceof Error ? err.message : 'No se pudo leer el portapapeles.');
    }
  }

  async onPasteSmartIntoEditor(mode: 'markdown' | 'code'): Promise<void> {
    if (!canReadPlatformClipboard()) {
      this.showToast('Usa Ctrl+V dentro del editor.');
      return;
    }
    try {
      const text = await readPlatformClipboardText();
      if (!text.trim()) {
        this.showToast('El portapapeles está vacío.');
        return;
      }
      if (mode === 'code') {
        this.editorComp()?.insertAtSelection(this.smartClipboard.wrapAsCodeBlock(text));
        this.showToast('Pegado como bloque de código');
        return;
      }
      const tsvTable = this.smartClipboard.convertTsvToMarkdown(text);
      const snippet = tsvTable ?? text;
      this.editorComp()?.insertAtSelection(snippet);
      this.showToast(tsvTable ? 'TSV convertido a tabla Markdown' : 'Markdown pegado en el editor');
    } catch {
      this.showToast('No se pudo leer el portapapeles.');
    }
  }

  onSmartPasteOffered(offer: SmartPasteOffer): void {
    this.smartPasteOffer.set(offer);
  }

  applySmartPasteConversion(): void {
    const offer = this.smartPasteOffer();
    this.smartPasteOffer.set(null);
    if (!offer) {
      return;
    }
    const converted = offer.isTsv
      ? this.smartClipboard.convertTsvToMarkdown(offer.plainText)
      : this.smartClipboard.convertHtmlToMarkdown(offer.rawHtml);

    if (!converted) {
      return;
    }
    this.editorComp()?.replaceRange(offer.from, offer.to, converted);
    this.showToast(offer.isTsv ? 'Convertido a tabla Markdown GFM' : 'HTML convertido a Markdown limpio');
  }

  async onDownloadActive(): Promise<void> {
    const doc = this.store.activeDocument();
    if (!doc) return;
    await this.onDownloadDocument(doc);
  }

  async onDownloadDocument(doc: MarkdownDocument): Promise<void> {
    try {
      const fileName = await this.exporter.downloadMarkdown(doc.title, doc.content);
      if (fileName) this.showToast(isAndroidApp() ? `Guardado: ${fileName}` : `Descargado: ${fileName}`);
    } catch {
      this.showToast('No se pudo guardar el archivo. Inténtalo de nuevo.');
    }
  }

  async onCopyMarkdown(): Promise<void> {
    const doc = this.store.activeDocument();
    if (!doc) {
      return;
    }
    this.copyMenuOpen.set(false);
    await this.exporter.copyMarkdown(doc.content);
    this.showToast('Markdown copiado al portapapeles');
  }

  async onCopyRenderedHtml(): Promise<void> {
    const doc = this.store.activeDocument();
    if (!doc) {
      return;
    }
    this.copyMenuOpen.set(false);
    const mode = await this.exporter.copyRenderedContent(this.store.rendered().html, doc.content);
    this.showToast(
      mode === 'rich'
        ? 'Contenido renderizado (HTML + texto) copiado'
        : 'Copiado como texto plano',
    );
  }

  async onPrintDocument(): Promise<void> {
    this.copyMenuOpen.set(false);
    try {
      await this.exporter.printDocument(this.store.activeDocument()?.title ?? 'Markora');
    } catch {
      this.showToast('No se pudo abrir el sistema de impresión.');
    }
  }

  onContentChange(nextContent: string): void {
    this.store.updateActiveContent(nextContent);
  }

  onTaskToggle(event: PreviewTaskToggleEvent): void {
    this.store.toggleChecklistAtLine(event.line, event.checked);
  }

  onEditorScrollLine(line: number): void {
    if (!this.store.settings().syncScroll || this.effectiveViewMode() !== 'split') {
      return;
    }
    this.previewComp()?.scrollToLine(line);
  }

  onPreviewScrollLine(line: number): void {
    if (!this.store.settings().syncScroll || this.effectiveViewMode() !== 'split') {
      return;
    }
    this.editorComp()?.scrollToLine(line);
  }

  onHeadingSelected(heading: DocumentHeading): void {
    this.activeCursorLine.set(heading.line);
    this.previewComp()?.scrollToHeading(heading.id);
    this.editorComp()?.focusAndRevealLine(heading.line);
  }

  async onOutlineSectionAction(action: OutlineSectionAction): Promise<void> {
    const doc = this.store.activeDocument();
    if (!doc) {
      return;
    }

    switch (action.type) {
      case 'copy': {
        const md = extractSectionMarkdown(doc.content, action.heading);
        await this.exporter.copyMarkdown(md);
        this.showToast(`Sección «${action.heading.text}» copiada`);
        return;
      }
      case 'promote':
      case 'demote': {
        const delta = action.type === 'promote' ? -1 : 1;
        const next = changeHeadingLevel(doc.content, action.heading.line, delta);
        this.applyUndoableTransform(next, 'Nivel de encabezado actualizado');
        return;
      }
      case 'moveUp':
      case 'moveDown': {
        const next = moveHeadingSection(
          doc.content,
          this.store.rendered().headings,
          action.index,
          action.type === 'moveUp' ? 'up' : 'down',
        );
        if (next !== doc.content) {
          this.applyUndoableTransform(next, 'Sección reordenada');
        }
        return;
      }
      case 'delete': {
        this.pendingDeleteSection.set(action.heading);
        return;
      }
    }
  }

  confirmDeleteSection(): void {
    const heading = this.pendingDeleteSection();
    this.pendingDeleteSection.set(null);
    const doc = this.store.activeDocument();
    if (!heading || !doc) {
      return;
    }
    const next = deleteHeadingSection(doc.content, heading);
    this.applyUndoableTransform(next, `Sección «${heading.text}» eliminada`);
  }

  async onPreviewBlockAction(event: PreviewBlockActionEvent): Promise<void> {
    const doc = this.store.activeDocument();
    if (!doc) {
      return;
    }

    switch (event.type) {
      case 'locate':
        if (this.effectiveViewMode() === 'preview') {
          this.store.setViewMode('split');
        }
        setTimeout(() => this.editorComp()?.focusAndRevealLine(event.startLine), 30);
        return;

      case 'select':
        if (this.effectiveViewMode() === 'preview') {
          this.store.setViewMode('split');
        }
        setTimeout(() => this.editorComp()?.selectLineRange(event.startLine, event.endLine), 30);
        return;

      case 'copyMarkdown': {
        const slice = getLineCharRange(doc.content, event.startLine, event.endLine).text;
        await this.exporter.copyMarkdown(slice);
        this.showToast('Bloque Markdown copiado');
        return;
      }

      case 'copyText':
        await this.exporter.copyMarkdown(event.plainText.trim());
        this.showToast('Texto del bloque copiado');
        return;

      case 'editTable': {
        const parsed = parseMarkdownTableAt(doc.content, event.startLine, event.endLine);
        if (!parsed) {
          this.showToast('No se pudo analizar la tabla de forma segura. Edítala en el código fuente.');
          this.editorComp()?.focusAndRevealLine(event.startLine);
          return;
        }
        this.editingTable.set(parsed);
        this.tableEditorOpen.set(true);
        return;
      }

      case 'duplicate': {
        const next = duplicateBlock(doc.content, event.startLine, event.endLine);
        this.applyUndoableTransform(next, 'Bloque duplicado');
        return;
      }

      case 'moveUp':
      case 'moveDown': {
        const next = moveBlockRelative(
          doc.content,
          this.store.rendered().blocks,
          event.startLine,
          event.type === 'moveUp' ? 'up' : 'down',
        );
        if (next !== doc.content) {
          this.applyUndoableTransform(next, 'Bloque reordenado');
        }
        return;
      }

      case 'delete': {
        const next = deleteBlock(doc.content, event.startLine, event.endLine);
        this.applyUndoableTransform(next, 'Bloque eliminado (Ctrl+Z para deshacer)');
        return;
      }
    }
  }

  openNewTableEditor(): void {
    const doc = this.store.activeDocument();
    if (doc) {
      const cursorLine = this.editorComp()?.getCursorLine() ?? this.activeCursorLine();
      const range = findTableRangeAtLine(doc.content, cursorLine);
      if (range) {
        const parsed = parseMarkdownTableAt(doc.content, range.startLine, range.endLine);
        if (parsed) {
          this.editingTable.set(parsed);
          this.tableEditorOpen.set(true);
          return;
        }
      }
    }
    this.editingTable.set(null);
    this.tableEditorOpen.set(true);
  }

  onTableEditorApplied(event: { markdown: string; startLine?: number; endLine?: number }): void {
    this.tableEditorOpen.set(false);
    const doc = this.store.activeDocument();
    if (!doc) {
      return;
    }

    if (event.startLine !== undefined && event.endLine !== undefined) {
      const next = replaceLineRange(doc.content, event.startLine, event.endLine, event.markdown);
      this.applyUndoableTransform(next, 'Tabla actualizada en el Markdown');
    } else {
      const snippet = `\n${event.markdown}\n`;
      if (this.editorComp()) {
        this.editorComp()!.insertAtSelection(snippet);
      } else {
        this.store.updateActiveContent(`${doc.content}${snippet}`);
      }
      this.showToast('Tabla insertada en el documento');
    }
  }

  async onFormatDocument(): Promise<void> {
    const doc = this.store.activeDocument();
    if (!doc) {
      return;
    }
    try {
      const formatted = await this.formatter.formatDocument(doc.content);
      if (formatted === doc.content) {
        this.showToast('El documento ya está formateado correctamente');
        return;
      }
      this.applyUndoableTransform(formatted, 'Documento formateado (Ctrl+Z para deshacer)');
    } catch {
      this.showToast('No se pudo formatear el documento.');
    }
  }

  onNavigateDiagnostic(item: MarkdownDiagnosticItem): void {
    if (this.effectiveViewMode() === 'preview') {
      this.store.setViewMode('split');
    }
    setTimeout(() => this.editorComp()?.focusAndRevealLine(item.line), 30);
  }

  onQuickFixDiagnostic(item: MarkdownDiagnosticItem): void {
    const doc = this.store.activeDocument();
    if (!doc || !item.applyFix) {
      return;
    }
    const next = item.applyFix(doc.content);
    this.applyUndoableTransform(next, `Corrección aplicada (${item.ruleId})`);
  }

  async onGlobalSearchSelect(match: SearchMatch): Promise<void> {
    await this.store.selectDocument(match.documentId);
    setTimeout(() => {
      this.editorComp()?.focusAndRevealLine(match.line);
      this.previewComp()?.scrollToLine(match.line);
    }, 40);
  }

  onRenameSubmitted(event: { id: string; title: string }): void {
    void this.store.renameDocument(event.id, event.title);
  }

  onDeleteRequested(doc: MarkdownDocument): void {
    this.pendingDeleteDoc.set(doc);
  }

  async confirmDelete(): Promise<void> {
    const doc = this.pendingDeleteDoc();
    this.pendingDeleteDoc.set(null);
    if (!doc) {
      return;
    }
    await this.store.deleteDocument(doc.id);
    this.showToast(`Documento eliminado: "${doc.title}"`);
  }

  async confirmRestoreOriginal(): Promise<void> {
    this.confirmRestoreOpen.set(false);
    await this.store.restoreOriginalContent();
    this.showToast('Contenido restaurado a la copia original importada');
  }

  async onManualPurge(): Promise<void> {
    const count = await this.store.runManualRetentionPurge();
    this.showToast(
      count > 0
        ? `Se eliminaron ${count} documento(s) vencido(s).`
        : 'No hay documentos vencidos pendientes de limpieza.',
    );
  }

  onDragOver(event: DragEvent): void {
    if (!event.dataTransfer?.types.includes('Files')) {
      return;
    }
    event.preventDefault();
    this.dragDepth += 1;
    this.isDraggingFiles.set(true);
  }

  onDragLeave(event: DragEvent): void {
    if (!this.isDraggingFiles()) {
      return;
    }
    event.preventDefault();
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) {
      this.isDraggingFiles.set(false);
    }
  }

  async onDrop(event: DragEvent): Promise<void> {
    if (!event.dataTransfer?.files?.length) {
      return;
    }
    event.preventDefault();
    this.dragDepth = 0;
    this.isDraggingFiles.set(false);
    await this.processImportedFiles(event.dataTransfer.files);
  }

  private applyUndoableTransform(nextContent: string, message: string): void {
    if (this.editorComp()) {
      this.editorComp()!.applyUndoableDocumentChange(nextContent);
    } else {
      this.store.updateActiveContent(nextContent);
    }
    this.showToast(message);
  }

  private registerWorkspaceCommands(): () => void {
    const hasDoc = () => this.store.activeDocument() !== null;
    return this.commands.registerAll([
      {
        id: 'doc.new',
        name: 'Nuevo documento',
        description: 'Crea un documento técnico en tu libreta local',
        category: 'Documento',
        run: () => this.onCreateFromTemplate('technical-doc'),
      },
      {
        id: 'doc.newEmpty',
        name: 'Nuevo documento vacío',
        description: 'Crea un documento Markdown en blanco',
        category: 'Documento',
        run: () => this.onCreateFromTemplate('empty'),
      },
      {
        id: 'doc.import',
        name: 'Importar archivo Markdown',
        description: 'Importa archivos .md, .markdown o .txt',
        category: 'Documento',
        run: () => this.triggerFileImport(),
      },
      {
        id: 'doc.pasteNew',
        name: 'Crear documento desde el portapapeles',
        description: 'Crea un nuevo documento con el contenido copiado',
        category: 'Documento',
        run: () => this.onPasteMarkdown(),
      },
      {
        id: 'doc.compare',
        name: 'Comparar documentos',
        description: 'Compara contra copia original, otro documento local o texto pegado',
        category: 'Documento',
        when: hasDoc,
        run: () => this.store.setCompareMode(!this.store.compareMode()),
      },
      {
        id: 'edit.format',
        name: 'Formatear documento (Prettier)',
        description: 'Formatea el Markdown completo de forma explícita y reversible',
        category: 'Edición',
        when: hasDoc,
        run: () => this.onFormatDocument(),
      },
      {
        id: 'edit.findReplace',
        name: 'Buscar y reemplazar en documento',
        description: 'Abre el panel de búsqueda y reemplazo de CodeMirror',
        category: 'Edición',
        shortcut: 'Ctrl+F',
        when: hasDoc,
        run: () => this.editorComp()?.openFindReplace(),
      },
      {
        id: 'edit.pasteMarkdown',
        name: 'Pegar como Markdown / Tabla TSV',
        description: 'Inserta el portapapeles convirtiendo TSV en tabla si aplica',
        category: 'Edición',
        when: hasDoc,
        run: () => this.onPasteSmartIntoEditor('markdown'),
      },
      {
        id: 'edit.pasteCode',
        name: 'Pegar como bloque de código',
        description: 'Envuelve el contenido del portapapeles en un bloque cercado',
        category: 'Edición',
        when: hasDoc,
        run: () => this.onPasteSmartIntoEditor('code'),
      },
      {
        id: 'insert.table',
        name: 'Insertar o editar tabla visual',
        description: 'Abre el editor visual de tablas Markdown GFM',
        category: 'Inserción',
        when: hasDoc,
        run: () => this.openNewTableEditor(),
      },
      {
        id: 'insert.mermaid',
        name: 'Insertar diagrama Mermaid',
        description: 'Inserta un bloque de diagrama Mermaid en el cursor',
        category: 'Inserción',
        when: hasDoc,
        run: () => this.editorComp()?.insertMermaidBlock(),
      },
      {
        id: 'nav.searchGlobal',
        name: 'Buscar en toda la libreta',
        description: 'Busca por título o contenido en documentos vigentes',
        category: 'Navegación',
        shortcut: 'Ctrl+K',
        run: () => this.searchOpen.set(true),
      },
      {
        id: 'nav.diagnostics',
        name: 'Mostrar u ocultar diagnósticos Markdown',
        description: 'Abre el panel de diagnósticos con correcciones rápidas',
        category: 'Navegación',
        when: hasDoc,
        run: () => this.diagnosticsOpen.update((v) => !v),
      },
      {
        id: 'view.split',
        name: 'Modo vista dividida',
        description: 'Muestra editor y previsualización lado a lado',
        category: 'Visualización',
        when: hasDoc,
        run: () => this.store.setViewMode('split'),
      },
      {
        id: 'view.editor',
        name: 'Modo solo editor',
        description: 'Maximiza el editor CodeMirror 6',
        category: 'Visualización',
        when: hasDoc,
        run: () => this.store.setViewMode('editor'),
      },
      {
        id: 'view.preview',
        name: 'Modo solo lectura',
        description: 'Oculta herramientas de edición y prioriza lectura',
        category: 'Visualización',
        when: hasDoc,
        run: () => this.store.setViewMode('preview'),
      },
      {
        id: 'view.focus',
        name: 'Alternar modo concentración',
        description: 'Oculta paneles secundarios para enfocarse en el documento',
        category: 'Visualización',
        when: hasDoc,
        run: () => this.toggleFocusMode(),
      },
      {
        id: 'view.sidebar',
        name: 'Mostrar u ocultar libreta lateral',
        description: 'Alterna el panel izquierdo de documentos',
        category: 'Visualización',
        shortcut: 'Ctrl+\\',
        run: () => this.store.toggleSidebar(),
      },
      {
        id: 'view.toc',
        name: 'Mostrar u ocultar navegador estructural',
        description: 'Alterna el panel derecho de encabezados',
        category: 'Visualización',
        run: () => this.store.updateSettings({ showToc: !this.store.settings().showToc }),
      },
      {
        id: 'view.theme',
        name: 'Alternar tema (Claro / Oscuro / Sistema)',
        description: 'Cambia la apariencia de la aplicación y el editor',
        category: 'Visualización',
        run: () => this.onCycleTheme(),
      },
      {
        id: 'view.resetLayout',
        name: 'Restaurar distribución predeterminada',
        description: 'Restablece paneles, tamaño y preferencias visuales',
        category: 'Visualización',
        run: () => this.onResetLayout(),
      },
      {
        id: 'export.download',
        name: 'Descargar Markdown (.md)',
        description: 'Guarda una copia local del documento actual',
        category: 'Exportación',
        when: hasDoc,
        run: () => this.onDownloadActive(),
      },
      {
        id: 'export.copyMd',
        name: 'Copiar Markdown',
        description: 'Copia el texto fuente Markdown al portapapeles',
        category: 'Exportación',
        when: hasDoc,
        run: () => this.onCopyMarkdown(),
      },
      {
        id: 'export.copyHtml',
        name: 'Copiar contenido renderizado (HTML)',
        description: 'Copia el HTML sanitizado y texto plano al portapapeles',
        category: 'Exportación',
        when: hasDoc,
        run: () => this.onCopyRenderedHtml(),
      },
      {
        id: 'export.print',
        name: 'Imprimir o guardar como PDF',
        description: 'Abre la impresión limpia del navegador',
        category: 'Exportación',
        when: hasDoc,
        run: () => this.onPrintDocument(),
      },
    ]);
  }

  private async processImportedFiles(files: FileList): Promise<void> {
    const result = await this.importer.importFiles(files);
    for (const item of result.imported) {
      await this.store.createImportedDocument(item.title, item.content);
    }

    if (result.imported.length > 0 && result.errors.length === 0) {
      this.showToast(
        result.imported.length === 1
          ? `Importado: "${result.imported[0].title}"`
          : `Importados ${result.imported.length} documentos`,
      );
    } else if (result.errors.length > 0) {
      this.showToast(result.errors[0].reason);
    }
  }

  showToast(message: string): void {
    this.toastMessage.set(message);
    if (this.toastTimer !== null) {
      clearTimeout(this.toastTimer);
    }
    this.toastTimer = setTimeout(() => {
      this.toastMessage.set(null);
    }, 3200);
  }
}
