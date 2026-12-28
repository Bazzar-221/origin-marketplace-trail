/**
 * Provider-agnostic payment interface.
 * Adding a new gateway = implementing this interface + registering in PaymentsModule.
 * The core PaymentsService never imports provider-specific code directly.
 */
export interface InitPaymentInput {
  internalReference: string;
  /** Original ORIGIN order ID, retained separately from the provider reference. */
  orderReference: string;
  idempotencyKey: string;
  amountMinorUnits: bigint;
  currency: string;
  customerEmail: string;
  customerName: string;
  returnUrl?: string;
  callbackUrl?: string;
  preferredPaymentMethods?: string[];
  description: string;
  metadata?: Record<string, string>;
}

export interface InitPaymentResult {
  checkoutUrl: string;
  providerReference?: string;
}

export interface VerifyPaymentResult {
  status: 'SUCCEEDED' | 'FAILED' | 'PENDING' | 'CANCELLED' | 'EXPIRED';
  amountMinorUnits: bigint;
  currency: string;
  providerReference: string;
  merchantReference?: string;
  rawResponse: unknown;
}

export interface RefundInput {
  providerReference: string;
  amountMinorUnits: bigint;
  currency: string;
  reason: string;
  idempotencyKey: string;
}

export interface RefundResult {
  success: boolean;
  refundReference?: string;
  rawResponse: unknown;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface IPaymentProvider {
  readonly name: string;
  readonly isEnabled: boolean;

  initPayment(input: InitPaymentInput): Promise<InitPaymentResult>;
  verifyPayment(providerReference: string): Promise<VerifyPaymentResult>;
  refund(input: RefundInput): Promise<RefundResult>;
}
