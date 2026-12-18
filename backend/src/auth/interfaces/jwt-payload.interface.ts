import { UserRole } from '@prisma/client';

export interface JwtPayload {
  sub: string;       // userId
  email: string;
  role: UserRole;
  jti: string;       // unique token ID for revocation
  iat?: number;
  exp?: number;
}
