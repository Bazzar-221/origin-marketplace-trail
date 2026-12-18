import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

/** Extracts the raw request body Buffer — used for webhook signature verification. */
export const RawBody = createParamDecorator((_data: unknown, ctx: ExecutionContext): Buffer => {
  const req = ctx.switchToHttp().getRequest<Request & { rawBody?: Buffer }>();
  if (!req.rawBody) {
    throw new Error('Raw body not available. Ensure rawBody middleware is configured.');
  }
  return req.rawBody;
});
