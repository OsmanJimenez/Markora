import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MarkoraDexieDatabase } from './database.service';
import { DexieDocumentRepository, DocumentExpiredError } from './document.repository';
import { MS_PER_DAY, RETENTION_DAYS } from '../retention/retention-policy';

describe('DexieDocumentRepository (IndexedDB integration)', () => {
  let db: MarkoraDexieDatabase;
  let repo: DexieDocumentRepository;
  let dbName: string;

  beforeEach(() => {
    dbName = `markora-test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    db = new MarkoraDexieDatabase(dbName);
    repo = new DexieDocumentRepository(db);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('creates, updates, and preserves originalContent and immutable expiresAt', async () => {
    const createdAt = Date.UTC(2026, 5, 1, 10, 0, 0);
    const created = await repo.create({
      title: 'PR #55 Review',
      content: '# Original',
      originalContent: '# Original',
      createdAt,
    });

    expect(created.expiresAt).toBe(createdAt + RETENTION_DAYS * MS_PER_DAY);

    const updated = await repo.update(
      created.id,
      { content: '# Modified' },
      createdAt + 5 * MS_PER_DAY,
    );

    expect(updated.content).toBe('# Modified');
    expect(updated.originalContent).toBe('# Original');
    expect(updated.createdAt).toBe(createdAt);
    // Editing MUST NOT extend expiresAt
    expect(updated.expiresAt).toBe(created.expiresAt);
  });

  it('excludes expired documents immediately and physically purges them from IndexedDB', async () => {
    const t0 = Date.UTC(2026, 0, 1, 0, 0, 0);
    const expiredDoc = await repo.create({
      title: 'Old Report',
      content: 'Old content',
      originalContent: 'Old original',
      createdAt: t0,
    });
    const activeDoc = await repo.create({
      title: 'Fresh Report',
      content: 'Fresh content',
      createdAt: t0 + 10 * MS_PER_DAY,
    });

    const day31 = t0 + 31 * MS_PER_DAY;

    // Excluded immediately from queries even before purge runs
    const listed = await repo.listActive(day31);
    expect(listed.map((d) => d.id)).toEqual([activeDoc.id]);
    expect(await repo.getActiveById(expiredDoc.id, day31)).toBeUndefined();
    expect(await repo.countActive(day31)).toBe(1);

    // Physical deletion removes both content and originalContent
    const purged = await repo.purgeExpired(day31);
    expect(purged).toEqual([expiredDoc.id]);
    expect(await db.documents.get(expiredDoc.id)).toBeUndefined();
    expect(await db.documents.get(activeDoc.id)).toBeDefined();
  });

  it('rejects updating an expired document and removes it physically', async () => {
    const t0 = Date.UTC(2026, 0, 1, 0, 0, 0);
    const doc = await repo.create({ title: 'Expiring', content: 'A', createdAt: t0 });
    const afterExpiry = t0 + 31 * MS_PER_DAY;

    await expect(repo.update(doc.id, { content: 'B' }, afterExpiry)).rejects.toThrow(
      DocumentExpiredError,
    );
    expect(await db.documents.get(doc.id)).toBeUndefined();
  });

  it('preserves active documents across database reopen (app update simulation)', async () => {
    const created = await repo.create({
      title: 'Persistent Note',
      content: 'Survives reload',
    });

    db.close();
    const reopenedDb = new MarkoraDexieDatabase(dbName);
    const reopenedRepo = new DexieDocumentRepository(reopenedDb);

    const loaded = await reopenedRepo.getActiveById(created.id);
    expect(loaded?.title).toBe('Persistent Note');
    expect(loaded?.content).toBe('Survives reload');

    reopenedDb.close();
  });
});
