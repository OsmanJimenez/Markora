import { DestroyRef, Injector, runInInjectionContext } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MarkdownRenderService } from '../markdown/markdown-render.service';
import { MarkdownDocument } from '../models/markdown-document.model';
import { IndexedDbDocumentRepository, UpdateDocumentInput } from '../persistence/document.repository';
import { DocumentRetentionService } from '../retention/document-retention.service';
import { WorkspaceStore } from './workspace.store';

type DeferredWrite = {
  id: string;
  patch: UpdateDocumentInput;
  resolve: () => void;
  reject: (error: Error) => void;
};

describe('WorkspaceStore serialized autosave', () => {
  let store: WorkspaceStore;
  let writes: DeferredWrite[];
  let persisted: Map<string, MarkdownDocument>;
  let cleanup: Array<() => void>;
  let remove: ReturnType<typeof vi.fn>;

  const document = (id: string): MarkdownDocument => ({
    id, title: id, content: 'Original', originalContent: 'Original',
    createdAt: 1, updatedAt: 1, expiresAt: Number.MAX_SAFE_INTEGER,
  });

  async function settle(): Promise<void> {
    for (let i = 0; i < 8; i++) await Promise.resolve();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('BroadcastChannel', undefined);
    cleanup = [];
    writes = [];
    persisted = new Map([['a', document('a')], ['b', document('b')]]);
    remove = vi.fn(async (id: string) => { persisted.delete(id); });
    const repository = {
      update: vi.fn((id: string, patch: UpdateDocumentInput) => new Promise<MarkdownDocument>((resolve, reject) => {
        writes.push({
          id,
          patch,
          resolve: () => {
            const next = { ...persisted.get(id)!, ...patch, updatedAt: Date.now() };
            persisted.set(id, next);
            resolve({ ...next });
          },
          reject,
        });
      })),
      delete: remove,
      listActive: async () => Array.from(persisted.values()),
    };
    const injector = Injector.create({ providers: [
      { provide: IndexedDbDocumentRepository, useValue: repository },
      { provide: DocumentRetentionService, useValue: {} },
      { provide: MarkdownRenderService, useValue: {} },
      { provide: DestroyRef, useValue: { onDestroy: (fn: () => void) => { cleanup.push(fn); return () => undefined; } } },
    ] });
    store = runInInjectionContext(injector, () => new WorkspaceStore());
    store.documents.set([document('a'), document('b')]);
    store.activeDocumentId.set('a');
  });

  afterEach(() => {
    cleanup.forEach(fn => fn());
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('never replaces newer typed text with a delayed older write, and concurrent flush joins the same drain', async () => {
    store.updateActiveContent('Prueba ');
    const first = store.flushPendingSave();
    expect(writes).toHaveLength(1);
    store.updateActiveContent('Prueba Android local');
    const second = store.flushPendingSave();
    expect(writes).toHaveLength(1); // no overlapping IndexedDB writes
    writes[0].resolve();
    await settle();
    expect(store.activeDocument()?.content).toBe('Prueba Android local');
    expect(writes).toHaveLength(2);
    expect(writes[1].patch.content).toBe('Prueba Android local');
    writes[1].resolve();
    await Promise.all([first, second]);
    expect(persisted.get('a')?.content).toBe('Prueba Android local');
    expect(store.activeDocument()?.content).toBe('Prueba Android local');
    expect(store.activeDocument()?.expiresAt).toBe(Number.MAX_SAFE_INTEGER);
    expect(store.saveStatus()).toBe('saved');
  });

  it('retains the in-memory draft when an earlier IndexedDB transaction completes before the debounce fires', async () => {
    store.updateActiveContent('Prueba ');
    const flush = store.flushPendingSave();
    store.updateActiveContent('Prueba Android local');
    writes[0].resolve();
    await settle();
    // This is the exact state consumed by MarkdownEditorComponent. On the old
    // implementation it became "Prueba ", causing an external editor reset.
    expect(store.activeDocument()?.content).toBe('Prueba Android local');
    expect(writes[1].patch.content).toBe('Prueba Android local');
    writes[1].resolve();
    await flush;
    expect(persisted.get('a')?.content).toBe('Prueba Android local');
  });

  it('queues a rename in another document without losing an active document edit', async () => {
    store.updateActiveContent('old snapshot');
    const flush = store.flushPendingSave();
    store.updateActiveContent('latest content');
    const rename = store.renameDocument('b', 'Nuevo título');
    expect(writes).toHaveLength(1);
    writes[0].resolve();
    await settle();
    expect(store.activeDocument()?.content).toBe('latest content');
    expect(writes[1].id).toBe('a');
    writes[1].resolve();
    await settle();
    expect(writes[2].id).toBe('b');
    expect(writes[2].patch.title).toBe('Nuevo título');
    writes[2].resolve();
    await Promise.all([flush, rename]);
    expect(persisted.get('a')?.content).toBe('latest content');
    expect(persisted.get('b')?.title).toBe('Nuevo título');
  });

  it('retains the latest unsaved draft after a failure and retries it explicitly, not in a busy loop', async () => {
    store.updateActiveContent('first');
    const flushed = store.flushPendingSave();
    store.updateActiveContent('newest unsaved');
    writes[0].reject(new Error('Synthetic delayed storage error'));
    await flushed;
    expect(writes).toHaveLength(1);
    expect(store.activeDocument()?.content).toBe('newest unsaved');
    expect(store.saveStatus()).toBe('error');
    const retry = store.flushPendingSave();
    expect(writes[1].patch.content).toBe('newest unsaved');
    writes[1].resolve();
    await retry;
    expect(store.saveStatus()).toBe('saved');
    expect(persisted.get('a')?.content).toBe('newest unsaved');
  });

  it('waits for an in-flight save before deleting, without resurrecting the document', async () => {
    store.updateActiveContent('first');
    const flush = store.flushPendingSave();
    store.updateActiveContent('discarded draft');
    const deletion = store.deleteDocument('a');
    expect(remove).not.toHaveBeenCalled();
    writes[0].resolve();
    await Promise.all([flush, deletion]);
    expect(remove).toHaveBeenCalledWith('a');
    expect(persisted.has('a')).toBe(false);
    expect(store.documents().some(doc => doc.id === 'a')).toBe(false);
    expect(writes).toHaveLength(1);
  });
});
