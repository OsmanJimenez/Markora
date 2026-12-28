import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  DEFAULT_WORKSPACE_SETTINGS,
  MarkdownDiagnosticItem,
  MarkdownDocument,
  SaveStatus,
  SortOrder,
  ViewMode,
  WorkspaceSettings,
} from '../models/markdown-document.model';
import { DOCUMENT_TEMPLATES, DocumentTemplate } from '../models/document-template.model';
import { toggleTaskAtLine } from '../markdown/checklist-transformer';
import { analyzeMarkdownDiagnostics } from '../markdown/diagnostics.engine';
import { MarkdownRenderService, RenderedMarkdownResult } from '../markdown/markdown-render.service';
import {
  IndexedDbDocumentRepository,
  StorageQuotaError,
} from '../persistence/document.repository';
import { DocumentRetentionService } from '../retention/document-retention.service';
import { isExpiringSoon } from '../retention/retention-policy';

const SETTINGS_STORAGE_KEY = 'markora:settings';
const ACTIVE_DOC_STORAGE_KEY = 'markora:activeDocId';
const AUTOSAVE_DEBOUNCE_MS = 400;
const BROADCAST_CHANNEL_NAME = 'markora-workspace-sync';

interface PendingDocumentPatch {
  id: string;
  title?: string;
  content?: string;
}

interface TabSyncMessage {
  senderId: string;
  type: 'updated' | 'created' | 'deleted' | 'purged';
  documentId?: string;
  updatedAt?: number;
}

@Injectable({ providedIn: 'root' })
export class WorkspaceStore {
  private readonly repository = inject(IndexedDbDocumentRepository);
  private readonly retention = inject(DocumentRetentionService);
  private readonly renderer = inject(MarkdownRenderService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly tabId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  private channel: BroadcastChannel | null = null;
  private autosaveTimer: ReturnType<typeof setTimeout> | null = null;
  // Keep edits for each document separately and serialize IndexedDB writes.
  // An older completion must never replace text typed while it was in flight.
  private readonly pendingPatches = new Map<string, PendingDocumentPatch>();
  private saveInFlight: Promise<void> | null = null;
  private savingPatchId: string | null = null;
  private discardSavingPatch = false;
  private activeMutations = 0;
  readonly restartLocked = signal(false);
  private restartInvalidated = false;

  // --- Reactive state signals ---
  readonly documents = signal<MarkdownDocument[]>([]);
  readonly activeDocumentId = signal<string | null>(null);
  readonly loading = signal<boolean>(true);
  readonly saveStatus = signal<SaveStatus>('saved');
  readonly storageError = signal<string | null>(null);
  readonly viewMode = signal<ViewMode>('split');
  readonly sidebarOpen = signal<boolean>(true);
  readonly compareMode = signal<boolean>(false);
  readonly sortOrder = signal<SortOrder>('updatedDesc');
  readonly sidebarQuery = signal<string>('');
  readonly settings = signal<WorkspaceSettings>(this.loadSettings());
  readonly tabConflict = signal<{ documentId: string; message: string } | null>(null);

  // --- Derived computed signals ---
  readonly activeDocument = computed<MarkdownDocument | null>(() => {
    const id = this.activeDocumentId();
    if (!id) {
      return null;
    }
    return this.documents().find((doc) => doc.id === id) ?? null;
  });

  readonly hasOriginalCopy = computed<boolean>(() => {
    const doc = this.activeDocument();
    return doc !== null && doc.originalContent !== undefined;
  });

  readonly hasChangesFromOriginal = computed<boolean>(() => {
    const doc = this.activeDocument();
    return doc !== null && doc.originalContent !== undefined && doc.content !== doc.originalContent;
  });

  readonly filteredDocuments = computed<MarkdownDocument[]>(() => {
    const query = this.sidebarQuery().trim().toLowerCase();
    const order = this.sortOrder();
    let list = [...this.documents()];

    if (query) {
      list = list.filter(
        (doc) =>
          doc.title.toLowerCase().includes(query) || doc.content.toLowerCase().includes(query),
      );
    }

    switch (order) {
      case 'updatedDesc':
        list.sort((a, b) => b.updatedAt - a.updatedAt);
        break;
      case 'updatedAsc':
        list.sort((a, b) => a.updatedAt - b.updatedAt);
        break;
      case 'titleAsc':
        list.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'expiresAsc':
        list.sort((a, b) => a.expiresAt - b.expiresAt);
        break;
    }

    return list;
  });

  readonly expiringSoonDocuments = computed<MarkdownDocument[]>(() => {
    const now = Date.now();
    return this.documents().filter((doc) => isExpiringSoon(doc, now));
  });

  readonly rendered = computed<RenderedMarkdownResult>(() => {
    const doc = this.activeDocument();
    if (!doc) {
      return { html: '', headings: [], blocks: [], taskStats: { completed: 0, total: 0 }, hasMermaid: false };
    }
    return this.renderer.render(doc.content);
  });

  readonly diagnostics = computed<MarkdownDiagnosticItem[]>(() => {
    const doc = this.activeDocument();
    if (!doc) {
      return [];
    }
    return analyzeMarkdownDiagnostics(doc.content, {
      enableStyleRules: this.settings().enableLintStyleRules,
    });
  });

  constructor() {
    this.setupBroadcastChannel();
    this.setupBeforeUnloadGuard();
  }

  private beginMutation(): void {
    if (this.restartLocked()) throw new Error('Operación bloqueada durante el reinicio seguro.');
    this.activeMutations++;
  }
  private endMutation(): void { this.activeMutations--; }
  canRestart(): boolean {
    return !this.loading() && !this.storageError() && !this.tabConflict() && this.saveStatus() === 'saved' &&
      !this.pendingPatches.size && !this.saveInFlight && !this.savingPatchId && !this.activeMutations && !this.restartInvalidated;
  }
  async prepareOtaRestart(): Promise<boolean> {
    if (this.restartLocked() || this.activeMutations || this.loading() || this.tabConflict()) return false;
    this.restartInvalidated = false;
    this.restartLocked.set(true);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    try { await this.flushPendingSave(); } catch { this.restartLocked.set(false); return false; }
    if (!this.canRestart()) { this.restartLocked.set(false); return false; }
    return true;
  }
  releaseRestartLock(): void { this.restartLocked.set(false); this.restartInvalidated = false; }
  async refreshAfterBackupRestore(): Promise<void> {
    if (!this.restartLocked() || !this.canRestart()) throw new Error('Estado de restauración inválido.');
    const docs = await this.repository.listActive();
    this.documents.set(docs);
    if (!docs.some(d => d.id === this.activeDocumentId())) this.selectDocumentImmediate(docs[0]?.id ?? null);
    this.broadcast({type:'created'});
  }

  async initialize(): Promise<void> {
    this.loading.set(true);
    this.storageError.set(null);

    try {
      // Purge expired documents BEFORE loading the notebook
      await this.retention.purgeExpired();
      const activeDocs = await this.repository.listActive();
      this.documents.set(activeDocs);

      const savedId = this.readLastActiveId();
      if (savedId && activeDocs.some((doc) => doc.id === savedId)) {
        this.activeDocumentId.set(savedId);
      } else if (activeDocs.length > 0) {
        this.activeDocumentId.set(activeDocs[0].id);
      } else {
        this.activeDocumentId.set(null);
      }

      this.retention.startLifecycleWatch((purgedIds) => {
        this.handlePurgedDocuments(purgedIds);
      });
    } catch (err) {
      this.storageError.set(
        err instanceof Error
          ? err.message
          : 'No se pudo inicializar el almacenamiento local IndexedDB.',
      );
    } finally {
      this.loading.set(false);
    }
  }

  async createFromTemplate(templateId: string = 'empty'): Promise<MarkdownDocument> {
    this.beginMutation();
    try {
    await this.flushPendingSave();
    if (this.pendingPatches.size || this.storageError()) throw new Error('Guarda los cambios pendientes primero.');
    const template: DocumentTemplate =
      DOCUMENT_TEMPLATES.find((t) => t.id === templateId) ?? DOCUMENT_TEMPLATES[0];

    const created = await this.repository.create({
      title: template.defaultTitle,
      content: template.content,
    });

    this.documents.update((docs) => [created, ...docs]);
    this.selectDocumentImmediate(created.id);
    this.compareMode.set(false);
    this.saveStatus.set('saved');
    this.broadcast({ type: 'created', documentId: created.id, updatedAt: created.updatedAt });
    return created;
    } finally { this.endMutation(); }
  }

  async createImportedDocument(title: string, content: string): Promise<MarkdownDocument> {
    this.beginMutation();
    try {
    await this.flushPendingSave();
    if (this.pendingPatches.size || this.storageError()) throw new Error('Guarda los cambios pendientes primero.');
    const created = await this.repository.create({
      title,
      content,
      originalContent: content, // Preserve original copy for @codemirror/merge diff
    });

    this.documents.update((docs) => [created, ...docs]);
    this.selectDocumentImmediate(created.id);
    this.compareMode.set(false);
    this.saveStatus.set('saved');
    this.broadcast({ type: 'created', documentId: created.id, updatedAt: created.updatedAt });
    return created;
    } finally { this.endMutation(); }
  }

  async selectDocument(id: string): Promise<void> {
    this.beginMutation();
    try {
    if (this.activeDocumentId() === id) {
      return;
    }
    await this.flushPendingSave();
    if (this.pendingPatches.size || this.storageError()) throw new Error('Guarda los cambios pendientes primero.');
    this.selectDocumentImmediate(id);
    this.compareMode.set(false);
    this.tabConflict.set(null);
    } finally { this.endMutation(); }
  }

  updateActiveContent(content: string): void {
    if (this.restartLocked()) this.restartInvalidated = true; // Never silently discard a late editor/IME write.
    const doc = this.activeDocument();
    if (!doc || doc.content === content) {
      return;
    }

    const updatedAt = Date.now();
    this.documents.update((docs) =>
      docs.map((item) => (item.id === doc.id ? { ...item, content, updatedAt } : item)),
    );

    this.scheduleAutosave(doc.id, { content });
  }

  toggleChecklistAtLine(lineNumber1Based: number, nextChecked?: boolean): void {
    const doc = this.activeDocument();
    if (!doc) {
      return;
    }
    const nextContent = toggleTaskAtLine(doc.content, lineNumber1Based, nextChecked);
    if (nextContent !== doc.content) {
      this.updateActiveContent(nextContent);
    }
  }

  async renameDocument(id: string, nextTitle: string): Promise<void> {
    this.beginMutation();
    try {
    const trimmed = nextTitle.trim() || 'Sin título';
    const existing = this.documents().find((d) => d.id === id);
    if (!existing || existing.title === trimmed) {
      return;
    }

    this.documents.update((docs) =>
      docs.map((doc) => (doc.id === id ? { ...doc, title: trimmed, updatedAt: Date.now() } : doc)),
    );
    this.scheduleAutosave(id, { title: trimmed });
    await this.flushPendingSave();
    } finally { this.endMutation(); }
  }

  async deleteDocument(id: string): Promise<void> {
    this.beginMutation();
    try {
    this.cancelAutosave(id);
    // A write already in progress cannot be cancelled at the IndexedDB level.
    // Wait for it before deleting, otherwise a late put could recreate the row.
    await this.flushPendingSave();
    await this.repository.delete(id);
    const remaining = this.documents().filter((d) => d.id !== id);
    this.documents.set(remaining);

    if (this.activeDocumentId() === id) {
      const nextId = remaining[0]?.id ?? null;
      this.selectDocumentImmediate(nextId);
      this.compareMode.set(false);
    }

    this.broadcast({ type: 'deleted', documentId: id });
    } finally { this.endMutation(); }
  }

  async restoreOriginalContent(): Promise<void> {
    this.beginMutation();
    try {
    const doc = this.activeDocument();
    if (!doc || doc.originalContent === undefined) {
      return;
    }

    this.cancelAutosave(doc.id);
    const original = doc.originalContent;
    this.documents.update((docs) =>
      docs.map((item) => (item.id === doc.id ? { ...item, content: original, updatedAt: Date.now() } : item)),
    );
    this.scheduleAutosave(doc.id, { content: original });
    await this.flushPendingSave();
    } finally { this.endMutation(); }
  }

  async flushPendingSave(): Promise<void> {
    // All callers (debounce, Ctrl+S, Android Back and backgrounding) join
    // the same drain; multiple concurrent puts must not reorder revisions.
    if (this.saveInFlight) {
      await this.saveInFlight;
      return;
    }
    if (this.pendingPatches.size === 0) return;

    const operation = this.drainPendingSaves();
    this.saveInFlight = operation;
    try {
      await operation;
    } finally {
      if (this.saveInFlight === operation) this.saveInFlight = null;
    }
  }

  private async drainPendingSaves(): Promise<void> {
    while (this.pendingPatches.size > 0) {
      if (this.autosaveTimer !== null) {
        clearTimeout(this.autosaveTimer);
        this.autosaveTimer = null;
      }

      const patch = this.pendingPatches.values().next().value!;
      this.pendingPatches.delete(patch.id);
      this.savingPatchId = patch.id;
      this.discardSavingPatch = false;
      this.saveStatus.set('saving');

      try {
        const updated = await this.repository.update(patch.id, {
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          ...(patch.content !== undefined ? { content: patch.content } : {}),
        });

        if (!this.discardSavingPatch) {
          const newer = this.pendingPatches.get(patch.id);
          this.documents.update((docs) => docs.map((current) => {
            if (current.id !== updated.id) return current;
            // Keep the newer draft and its edit timestamp. Replacing it with
            // the earlier stored snapshot causes CodeMirror to reset selection
            // and may split or erase text entered during the write.
            return {
              ...updated,
              ...(newer?.title !== undefined ? { title: newer.title } : {}),
              ...(newer?.content !== undefined ? { content: newer.content } : {}),
              ...(newer ? { updatedAt: current.updatedAt } : {}),
            };
          }));
          this.storageError.set(null);
          this.broadcast({ type: 'updated', documentId: updated.id, updatedAt: updated.updatedAt });
        }
        this.saveStatus.set(this.pendingPatches.size ? 'unsaved' : 'saved');
      } catch (err) {
        if (!this.discardSavingPatch) {
          // Retain unsaved bytes for an explicit retry or a later edit.
          // Newer fields win over the failed older patch.
          this.pendingPatches.set(patch.id, {
            ...patch,
            ...this.pendingPatches.get(patch.id),
          });
          this.handlePersistenceError(err);
          return; // Do not repeatedly retry a storage/quota error in a loop.
        }
        this.saveStatus.set(this.pendingPatches.size ? 'unsaved' : 'saved');
      } finally {
        this.savingPatchId = null;
        this.discardSavingPatch = false;
      }
    }
  }

  async reloadFromStorage(): Promise<void> {
    this.beginMutation();
    try {
    await this.flushPendingSave();
    if (this.pendingPatches.size || this.saveInFlight || this.saveStatus() !== 'saved' || this.storageError()) throw new Error('Hay cambios sin guardar.');
    await this.retention.purgeExpired();
    const docs = await this.repository.listActive();
    this.documents.set(docs);
    const activeId = this.activeDocumentId();
    if (activeId && !docs.some((d) => d.id === activeId)) {
      this.selectDocumentImmediate(docs[0]?.id ?? null);
    }
    this.tabConflict.set(null);
    this.saveStatus.set('saved');
    } finally { this.endMutation(); }
  }

  async runManualRetentionPurge(): Promise<number> {
    this.beginMutation();
    try {
    const purgedIds = await this.retention.purgeExpired();
    if (purgedIds.length > 0) {
      this.handlePurgedDocuments(purgedIds);
    }
    return purgedIds.length;
    } finally { this.endMutation(); }
  }

  setViewMode(mode: ViewMode): void {
    this.viewMode.set(mode);
    if (this.compareMode()) {
      this.compareMode.set(false);
    }
  }

  toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  setCompareMode(enabled: boolean): void {
    if (enabled && !this.activeDocument()) {
      return;
    }
    this.compareMode.set(enabled);
  }

  resetLayout(): void {
    this.updateSettings({
      ...DEFAULT_WORKSPACE_SETTINGS,
      focusMode: false,
    });
    this.sidebarOpen.set(true);
    this.viewMode.set('split');
    this.compareMode.set(false);
  }

  updateSettings(partial: Partial<WorkspaceSettings>): void {
    if (this.restartLocked()) return;
    const next = { ...this.settings(), ...partial };
    this.settings.set(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
  }

  dismissTabConflict(): void {
    this.tabConflict.set(null);
  }

  private scheduleAutosave(id: string, patch: { title?: string; content?: string }): void {
    this.pendingPatches.set(id, {
      id,
      ...this.pendingPatches.get(id),
      ...patch,
    });
    this.saveStatus.set('unsaved');

    if (this.autosaveTimer !== null) {
      clearTimeout(this.autosaveTimer);
    }

    this.autosaveTimer = setTimeout(() => {
      void this.flushPendingSave();
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  private cancelAutosave(id?: string): void {
    if (id !== undefined) {
      this.pendingPatches.delete(id);
      if (this.savingPatchId === id) this.discardSavingPatch = true;
    } else {
      this.pendingPatches.clear();
      if (this.savingPatchId !== null) this.discardSavingPatch = true;
    }
    if (this.pendingPatches.size === 0 && this.autosaveTimer !== null) {
      clearTimeout(this.autosaveTimer);
      this.autosaveTimer = null;
    }
  }

  private selectDocumentImmediate(id: string | null): void {
    this.activeDocumentId.set(id);
    try {
      if (id) {
        localStorage.setItem(ACTIVE_DOC_STORAGE_KEY, id);
      } else {
        localStorage.removeItem(ACTIVE_DOC_STORAGE_KEY);
      }
    } catch {
      // Ignore storage failures
    }
  }

  private handlePurgedDocuments(purgedIds: string[]): void {
    if (this.restartLocked()) this.restartInvalidated = true;
    const purgedSet = new Set(purgedIds);
    for (const id of purgedIds) this.cancelAutosave(id);
    const remaining = this.documents().filter((d) => !purgedSet.has(d.id));
    this.documents.set(remaining);
    if (this.activeDocumentId() && purgedSet.has(this.activeDocumentId()!)) {
      this.selectDocumentImmediate(remaining[0]?.id ?? null);
      this.compareMode.set(false);
    }
    this.broadcast({ type: 'purged' });
  }

  private handlePersistenceError(err: unknown): void {
    this.saveStatus.set('error');
    if (err instanceof StorageQuotaError) {
      this.storageError.set(err.message);
    } else if (err instanceof Error) {
      this.storageError.set(err.message);
    } else {
      this.storageError.set('Error al guardar en IndexedDB.');
    }
  }

  private setupBroadcastChannel(): void {
    if (typeof BroadcastChannel === 'undefined') {
      return;
    }
    try {
      this.channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      this.channel.onmessage = (event: MessageEvent<TabSyncMessage>) => {
        const msg = event.data;
        if (!msg || msg.senderId === this.tabId) {
          return;
        }
        if (this.restartLocked()) this.restartInvalidated = true;
        const activeId = this.activeDocumentId();
        if (msg.type === 'updated' && msg.documentId && msg.documentId === activeId) {
          this.tabConflict.set({
            documentId: msg.documentId,
            message:
              'Este documento fue modificado en otra pestaña. Recarga para ver la versión más reciente.',
          });
          return;
        }
        if (msg.type === 'deleted' && msg.documentId && msg.documentId === activeId) {
          this.tabConflict.set({
            documentId: msg.documentId,
            message: 'Este documento fue eliminado en otra pestaña.',
          });
          return;
        }
        // Silently refresh list for non-active documents
        void this.refreshDocumentListQuietly();
      };

      this.destroyRef.onDestroy(() => {
        this.channel?.close();
        this.channel = null;
      });
    } catch {
      // BroadcastChannel unavailable
    }
  }

  private async refreshDocumentListQuietly(): Promise<void> {
    if (this.restartLocked()) return;
    if (this.pendingPatches.size || this.saveInFlight) return;
    const before = this.documents();
    const docs = await this.repository.listActive();
    if (this.pendingPatches.size || this.saveInFlight || this.documents() !== before) return;
    this.documents.set(docs);
  }

  private broadcast(payload: Omit<TabSyncMessage, 'senderId'>): void {
    try {
      this.channel?.postMessage({ ...payload, senderId: this.tabId } satisfies TabSyncMessage);
    } catch {
      // Ignore BroadcastChannel errors
    }
  }

  private setupBeforeUnloadGuard(): void {
    if (typeof window === 'undefined') {
      return;
    }
    const handler = (event: BeforeUnloadEvent) => {
      if (this.pendingPatches.size || this.saveInFlight) {
        void this.flushPendingSave();
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('beforeunload', handler);
      this.cancelAutosave();
    });
  }

  private loadSettings(): WorkspaceSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_WORKSPACE_SETTINGS, ...JSON.parse(raw) };
      }
    } catch {
      // Ignore invalid JSON
    }
    return { ...DEFAULT_WORKSPACE_SETTINGS };
  }

  private readLastActiveId(): string | null {
    try {
      return localStorage.getItem(ACTIVE_DOC_STORAGE_KEY);
    } catch {
      return null;
    }
  }
}
