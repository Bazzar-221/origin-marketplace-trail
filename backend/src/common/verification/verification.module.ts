import { Global, Module } from '@nestjs/common';
import { VerificationPolicyService } from './verification-policy.service';

@Global()
@Module({ providers: [VerificationPolicyService], exports: [VerificationPolicyService] })
export class VerificationModule {}
