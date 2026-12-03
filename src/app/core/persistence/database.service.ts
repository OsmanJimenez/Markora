import { Injectable } from '@angular/core';
import Dexie, { Table } from 'dexie';
import { MarkdownDocument } from '../models/markdown-document.model';

export const MARKORA_DB_NAME = 'markora-local-db';
export const MARKORA_DB_VERSION = 1;

export class MarkoraDexieDatabase extends Dexie {
  documents!: Table<MarkdownDocument, string>;

  constructor(dbName: string = MARKORA_DB_NAME) {
    super(dbName);
    this.version(MARKORA_DB_VERSION).stores({
      documents: 'id, updatedAt, expiresAt, createdAt, title',
    });
  }
}

@Injectable({ providedIn: 'root' })
export class DatabaseService {
  readonly db: MarkoraDexieDatabase;

  constructor() {
    this.db = new MarkoraDexieDatabase(MARKORA_DB_NAME);
  }

  async estimateStorage(): Promise<{ usageBytes: number; quotaBytes: number } | null> {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
      return null;
    }
    try {
      const estimate = await navigator.storage.estimate();
      return {
        usageBytes: estimate.usage ?? 0,
        quotaBytes: estimate.quota ?? 0,
      };
    } catch {
      return null;
    }
  }
}
