import { corsAllowedHeaders, corsMethods, corsOriginCallback, parseCorsOrigins } from '../src/config/cors';

describe('CORS configuration', () => {
  it('accepts multiple exact local and production origins from environment configuration', () => {
    expect(parseCorsOrigins('http://localhost:8082, https://origin.com,https://admin.origin.com,https://staff.origin.com'))
      .toEqual(['http://localhost:8082', 'https://origin.com', 'https://admin.origin.com', 'https://staff.origin.com']);
  });

  it('rejects wildcards, paths, and invalid schemes', () => {
    expect(() => parseCorsOrigins('*')).toThrow(/wildcard/);
    expect(() => parseCorsOrigins('https://origin.com/admin')).toThrow(/exact http\(s\) origins/);
    expect(() => parseCorsOrigins('file://origin.com')).toThrow(/exact http\(s\) origins/);
    expect(() => parseCorsOrigins(' , ')).toThrow(/at least one/);
  });

  it('allows only configured browser origins and includes required preflight methods and headers', async () => {
    const callback = corsOriginCallback(['http://localhost:8082']);
    const result = (origin: string | undefined) => new Promise<boolean>((resolve, reject) => {
      callback(origin, (error, allowed) => error ? reject(error) : resolve(Boolean(allowed)));
    });

    await expect(result('http://localhost:8082')).resolves.toBe(true);
    await expect(result('http://localhost:8081')).resolves.toBe(false);
    await expect(result(undefined)).resolves.toBe(false);
    expect(corsMethods).toEqual(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);
    expect(corsAllowedHeaders).toEqual(expect.arrayContaining(['Accept', 'Content-Type', 'Authorization', 'Idempotency-Key']));
  });
});
