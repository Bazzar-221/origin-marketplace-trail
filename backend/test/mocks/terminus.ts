import { Module } from '@nestjs/common';

export function HealthCheck() {
  return () => undefined;
}

export class HealthCheckService {
  async check(checks: Array<() => Promise<unknown>>) {
    return { status: 'ok', details: await Promise.all(checks.map((check) => check())) };
  }
}

export class PrismaHealthIndicator {
  pingCheck() {
    return async () => ({ status: 'up' });
  }
}

@Module({ providers: [HealthCheckService, PrismaHealthIndicator], exports: [HealthCheckService, PrismaHealthIndicator] })
export class TerminusModule {}
