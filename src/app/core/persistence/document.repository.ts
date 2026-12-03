import { Injectable, inject } from '@angular/core';
import { MarkdownDocument } from '../models/markdown-document.model';
import {
  computeExpiresAt,
  filterActiveDocuments,
  isDocumentExpired,
} from '../retention/retention-policy';
import { DatabaseService, MarkoraDexieDatabase } from './database.service';

export interface CreateDocumentInput {
  id?: string;
  title: string;
  content: string;
  originalContent?: string;
  createdAt?: number;
}

export interface UpdateDocumentInput {
  title?: string;
  content?: string;
  updatedAt?: number;
}

export interface DocumentRepository {
  listActive(now?: number): Promise<MarkdownDocument[]>;
  getActiveById(id: string, now?: number): Promise<MarkdownDocument | undefined>;
  create(input: CreateDocumentInput): Promise<MarkdownDocument>;
  update(id: string, patch: UpdateDocumentInput, now?: number): Promise<MarkdownDocument>;
  delete(id: string): Promise<void>;
  purgeExpired(now?: number): Promise<string[]>;
  countActive(now?: number): Promise<number>;
}

export class StorageQuotaError extends Error {
  constructor(message = 'No hay espacio suficiente en el almacenamiento local del navegador.') {
    super(message);
    this.name = 'StorageQuotaError';
  }
}

export class DocumentExpiredError extends Error {
  constructor(id: string) {
    super(`El documento "${id}" ha expirado y ya no está disponible.`);
    this.name = 'DocumentExpiredError';
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isQuotaError(err: unknown): boolean {
  if (!(err instanceof Error)) {
    return false;
  }
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.message.toLowerCase().includes('quota')
  );
}

/**
 * Pure Dexie-backed repository that can be instantiated directly in tests
 * with an isolated MarkoraDexieDatabase or injected via Angular DI.
 */
export class DexieDocumentRepository implements DocumentRepository {
  constructor(private readonly db: MarkoraDexieDatabase) {}

  async listActive(now: number = Date.now()): Promise<MarkdownDocument[]> {
    const all = await this.db.documents.orderBy('updatedAt').reverse().toArray();
    return filterActiveDocuments(all, now);
  }

  async getActiveById(id: string, now: number = Date.now()): Promise<MarkdownDocument | undefined> {
    const doc = await this.db.documents.get(id);
    if (!doc || isDocumentExpired(doc, now)) {
      return undefined;
    }
    return doc;
  }

  async create(input: CreateDocumentInput): Promise<MarkdownDocument> {
    const createdAt = input.createdAt ?? Date.now();
    const doc: MarkdownDocument = {
      id: input.id ?? generateId(),
      title: input.title.trim() || 'Sin título',
      content: input.content,
      ...(input.originalContent !== undefined ? { originalContent: input.originalContent } : {}),
      createdAt,
      updatedAt: createdAt,
      expiresAt: computeExpiresAt(createdAt),
    };

    try {
      await this.db.documents.put(doc);
      return doc;
    } catch (err) {
      if (isQuotaError(err)) {
        throw new StorageQuotaError();
      }
      throw err;
    }
  }

  async update(
    id: string,
    patch: UpdateDocumentInput,
    now: number = Date.now(),
  ): Promise<MarkdownDocument> {
    const existing = await this.db.documents.get(id);
    if (!existing) {
      throw new Error(`Documento "${id}" no encontrado.`);
    }
    if (isDocumentExpired(existing, now)) {
      await this.db.documents.delete(id);
      throw new DocumentExpiredError(id);
    }

    // Editing MUST NEVER modify createdAt or expiresAt.
    const updated: MarkdownDocument = {
      ...existing,
      title: patch.title !== undefined ? patch.title.trim() || 'Sin título' : existing.title,
      content: patch.content !== undefined ? patch.content : existing.content,
      updatedAt: patch.updatedAt ?? now,
      createdAt: existing.createdAt,
      expiresAt: existing.expiresAt,
    };

    try {
      await this.db.documents.put(updated);
      return updated;
    } catch (err) {
      if (isQuotaError(err)) {
        throw new StorageQuotaError();
      }
      throw err;
    }
  }

  async delete(id: string): Promise<void> {
    await this.db.documents.delete(id);
  }

  async purgeExpired(now: number = Date.now()): Promise<string[]> {
    const expired = await this.db.documents.where('expiresAt').belowOrEqual(now).toArray();
    if (expired.length === 0) {
      return [];
    }
    const ids = expired.map((doc) => doc.id);
    await this.db.documents.bulkDelete(ids);
    return ids;
  }

  async countActive(now: number = Date.now()): Promise<number> {
    return this.db.documents.where('expiresAt').above(now).count();
  }
}

@Injectable({ providedIn: 'root' })
export class IndexedDbDocumentRepository extends DexieDocumentRepository {
  constructor() {
    super(inject(DatabaseService).db);
  }
}
