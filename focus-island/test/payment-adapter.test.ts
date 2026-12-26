import { expect, test } from 'vitest';
import { paymentAdapter } from '../worker/payment-adapter';

test('all future payment adapters are closed in the sandbox release', async () => {
  for (const provider of ['promptpay','gateway','apple','google'] as const) {
    const api = paymentAdapter(provider);
    await expect(api.start({orderId:'test',currency:'THB',minorUnits:5900})).rejects.toMatchObject({status:503});
    await expect(api.verify(new Request('https://example.test/receipt'))).rejects.toMatchObject({status:503});
  }
});
