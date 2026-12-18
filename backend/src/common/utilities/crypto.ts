import { createHmac, timingSafeEqual, randomBytes, createHash } from 'crypto';

/**
 * Constant-time HMAC-SHA256 comparison.
 * Both values must be hex strings of equal length to avoid timing leaks.
 */
export function verifyHmacSha256(
  payload: Buffer | string,
  secret: string,
  expectedHex: string,
): boolean {
  const actual = createHmac('sha256', secret)
    .update(typeof payload === 'string' ? Buffer.from(payload, 'utf8') : payload)
    .digest('hex');
  if (actual.length !== expectedHex.length) return false;
  return timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expectedHex, 'hex'));
}

/** SHA-256 hex hash of a string (for idempotency keys, non-secret tokens). */
export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** Generate a cryptographically random URL-safe token. */
export function generateToken(byteLength = 32): string {
  return randomBytes(byteLength).toString('base64url');
}

/** Generate a URL-safe reference ID (shorter). */
export function generateReference(prefix = ''): string {
  const bytes = randomBytes(12).toString('hex').toUpperCase();
  return prefix ? `${prefix}-${bytes}` : bytes;
}
