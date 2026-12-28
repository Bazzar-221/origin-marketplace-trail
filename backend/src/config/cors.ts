export type CorsCallback = (error: Error | null, allowed?: boolean) => void;

/** Parse an explicit comma-separated list of browser origins. Wildcards and URL paths are rejected. */
export function parseCorsOrigins(value: string | undefined): string[] {
  const origins = [...new Set((value ?? '').split(',').map((item) => item.trim()).filter(Boolean))];
  if (origins.length === 0) throw new Error('CORS_ORIGINS must contain at least one explicit origin.');

  for (const origin of origins) {
    if (origin === '*') throw new Error('CORS_ORIGINS cannot contain a wildcard when credentialed requests are enabled.');
    let parsed: URL;
    try { parsed = new URL(origin); } catch { throw new Error(`Invalid CORS origin: ${origin}`); }
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin || parsed.username || parsed.password) {
      throw new Error(`CORS_ORIGINS entries must be exact http(s) origins without paths: ${origin}`);
    }
  }
  return origins;
}

export function corsOriginCallback(origins: readonly string[]) {
  const allowed = new Set(origins);
  return (origin: string | undefined, callback: CorsCallback): void => {
    // Requests without Origin are server-to-server/CLI calls and need no CORS headers.
    callback(null, origin !== undefined && allowed.has(origin));
  };
}

export const corsMethods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
export const corsAllowedHeaders = [
  'Accept',
  'Content-Type',
  'Authorization',
  'X-Correlation-ID',
  'Idempotency-Key',
];
