class PaymentUnavailable extends Error {
  readonly status = 503;
  constructor() { super('payments-disabled'); }
}

export type PaymentProvider = 'promptpay' | 'gateway' | 'apple' | 'google';
export interface PaymentRequest {
  readonly orderId: string;
  readonly currency: string;
  readonly minorUnits: number;
}
export interface PaymentAdapter {
  readonly provider: PaymentProvider;
  start(order: PaymentRequest): Promise<{ checkoutUrl: string }>;
  // A future adapter must validate the signed notification or verify a receipt with its issuer.
  verify(request: Request): Promise<{
    eventId: string; externalId: string; orderId: string; currency: string;
    minorUnits: number; state: 'paid' | 'refunded' | 'cancelled' | 'renewed';
  }>;
}
export function paymentAdapter(provider: PaymentProvider): PaymentAdapter {
  const closed = async (): Promise<never> => { throw new PaymentUnavailable(); };
  return { provider, start: closed, verify: closed };
}
