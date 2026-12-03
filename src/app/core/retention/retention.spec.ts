import { describe, expect, it } from 'vitest';
import {
  EXPIRING_SOON_DAYS,
  MS_PER_DAY,
  RETENTION_DAYS,
  computeExpiresAt,
  filterActiveDocuments,
  getDaysRemaining,
  isDocumentExpired,
  isExpiringSoon,
} from './retention-policy';

describe('retention-policy', () => {
  const baseTime = Date.UTC(2026, 0, 1, 12, 0, 0);

  it('computes expiresAt as exactly createdAt + 30 days', () => {
    expect(RETENTION_DAYS).toBe(30);
    expect(computeExpiresAt(baseTime)).toBe(baseTime + 30 * MS_PER_DAY);
  });

  it('treats documents with expiresAt <= now as expired', () => {
    const expiresAt = computeExpiresAt(baseTime);
    expect(isDocumentExpired({ expiresAt }, expiresAt - 1)).toBe(false);
    expect(isDocumentExpired({ expiresAt }, expiresAt)).toBe(true);
    expect(isDocumentExpired({ expiresAt }, expiresAt + 5000)).toBe(true);
  });

  it('warns when remaining time is <= 3 days and document is not expired', () => {
    expect(EXPIRING_SOON_DAYS).toBe(3);
    const expiresAt = computeExpiresAt(baseTime);

    // 4 days left -> not expiring soon
    expect(isExpiringSoon({ expiresAt }, expiresAt - 4 * MS_PER_DAY)).toBe(false);
    // Exactly 3 days left -> expiring soon
    expect(isExpiringSoon({ expiresAt }, expiresAt - 3 * MS_PER_DAY)).toBe(true);
    // 1 hour left -> expiring soon
    expect(isExpiringSoon({ expiresAt }, expiresAt - 3600_000)).toBe(true);
    // Already expired -> false (must be purged, not warned)
    expect(isExpiringSoon({ expiresAt }, expiresAt)).toBe(false);
  });

  it('calculates remaining whole days rounded up', () => {
    const expiresAt = computeExpiresAt(baseTime);
    expect(getDaysRemaining({ expiresAt }, baseTime)).toBe(30);
    expect(getDaysRemaining({ expiresAt }, expiresAt - 1000)).toBe(1);
    expect(getDaysRemaining({ expiresAt }, expiresAt)).toBe(0);
    expect(getDaysRemaining({ expiresAt }, expiresAt + MS_PER_DAY)).toBe(0);
  });

  it('filters expired documents immediately out of any collection', () => {
    const now = baseTime + 15 * MS_PER_DAY;
    const docs = [
      { id: 'active', expiresAt: now + MS_PER_DAY },
      { id: 'expired-exact', expiresAt: now },
      { id: 'expired-past', expiresAt: now - MS_PER_DAY },
    ];
    const active = filterActiveDocuments(docs, now);
    expect(active.map((d) => d.id)).toEqual(['active']);
  });
});
