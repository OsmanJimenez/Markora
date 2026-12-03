import { MarkdownDocument } from '../models/markdown-document.model';

export const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const RETENTION_DAYS = 30;
export const EXPIRING_SOON_DAYS = 3;
export const RETENTION_MS = RETENTION_DAYS * MS_PER_DAY;
export const EXPIRING_SOON_MS = EXPIRING_SOON_DAYS * MS_PER_DAY;

/**
 * Computes the immutable expiration timestamp: createdAt + 30 days.
 * Editing a document must NEVER modify expiresAt.
 */
export function computeExpiresAt(createdAt: number): number {
  return createdAt + RETENTION_MS;
}

/**
 * Returns true if the document is expired at the given reference timestamp.
 */
export function isDocumentExpired(
  doc: Pick<MarkdownDocument, 'expiresAt'>,
  now: number = Date.now(),
): boolean {
  return doc.expiresAt <= now;
}

/**
 * Returns remaining milliseconds (0 if expired).
 */
export function getRemainingMs(
  doc: Pick<MarkdownDocument, 'expiresAt'>,
  now: number = Date.now(),
): number {
  return Math.max(0, doc.expiresAt - now);
}

/**
 * Returns remaining whole days rounded up (0 if expired).
 */
export function getDaysRemaining(
  doc: Pick<MarkdownDocument, 'expiresAt'>,
  now: number = Date.now(),
): number {
  const remaining = getRemainingMs(doc, now);
  if (remaining === 0) {
    return 0;
  }
  return Math.ceil(remaining / MS_PER_DAY);
}

/**
 * Returns true when the document is active and expires within 3 days.
 */
export function isExpiringSoon(
  doc: Pick<MarkdownDocument, 'expiresAt'>,
  now: number = Date.now(),
): boolean {
  if (isDocumentExpired(doc, now)) {
    return false;
  }
  return doc.expiresAt - now <= EXPIRING_SOON_MS;
}

/**
 * Filters out expired documents immediately from any query result.
 */
export function filterActiveDocuments<T extends Pick<MarkdownDocument, 'expiresAt'>>(
  docs: readonly T[],
  now: number = Date.now(),
): T[] {
  return docs.filter((doc) => !isDocumentExpired(doc, now));
}
