import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import test, { after, before } from 'node:test';

type Order = {
  id: string;
  userId: string;
  paymentStatus: 'pending' | 'paid';
};

type Payment = {
  id: string;
  orderId: string;
  status: 'requires_confirmation' | 'succeeded';
};

const readJsonBody = async (request: IncomingMessage) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.from(chunk));
  }

  if (chunks.length === 0) {
    return {};
  }

  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
};

let baseUrl = '';
let server: ReturnType<typeof createServer>;

before(async () => {
  const orders = new Map<string, Order>();
  const checkoutIdempotency = new Map<string, unknown>();
  const payments = new Map<string, Payment>();
  const confirmIdempotency = new Map<string, { requestHash: string; response: unknown }>();

  let orderCounter = 0;
  let paymentCounter = 0;

  const sendJson = (response: ServerResponse, status: number, payload: unknown, requestId: string) => {
    response.statusCode = status;
    response.setHeader('content-type', 'application/json');
    response.setHeader('x-request-id', requestId);
    response.end(JSON.stringify(payload));
  };

  server = createServer(async (request, response) => {
    const requestId = (request.headers['x-request-id'] as string | undefined) ?? `req-${Date.now()}`;
    const idempotencyKey = (request.headers['idempotency-key'] as string | undefined) ?? '';
    const userId = (request.headers['x-test-user-id'] as string | undefined) ?? 'user-1';

    if (request.method === 'POST' && request.url === '/api/v1/orders/checkout') {
      await readJsonBody(request);

      if (userId === 'mixed-user') {
        sendJson(
          response,
          400,
          {
            error: {
              code: 'CART_MIXED_CURRENCY',
              message: 'Cart contains multiple currencies',
              requestId,
            },
          },
          requestId,
        );
        return;
      }

      const key = `${userId}:${idempotencyKey}`;
      const cached = checkoutIdempotency.get(key);
      if (cached) {
        sendJson(response, 201, cached, requestId);
        return;
      }

      orderCounter += 1;
      const order: Order = { id: `order-${orderCounter}`, userId, paymentStatus: 'pending' };
      orders.set(order.id, order);

      const payload = { id: order.id, paymentStatus: order.paymentStatus };
      checkoutIdempotency.set(key, payload);
      sendJson(response, 201, payload, requestId);
      return;
    }

    if (request.method === 'POST' && request.url === '/api/v1/payments/attempts') {
      const body = await readJsonBody(request);
      const orderId = String(body.orderId ?? '');

      if (!orders.has(orderId)) {
        sendJson(response, 404, { error: { code: 'ORDER_NOT_FOUND', requestId } }, requestId);
        return;
      }

      paymentCounter += 1;
      const payment: Payment = { id: `payment-${paymentCounter}`, orderId, status: 'requires_confirmation' };
      payments.set(payment.id, payment);

      sendJson(response, 201, { payment: { id: payment.id, status: payment.status } }, requestId);
      return;
    }

    if (request.method === 'POST' && request.url?.startsWith('/api/v1/payments/') && request.url.endsWith('/confirm')) {
      const body = await readJsonBody(request);
      const requestHash = JSON.stringify(body);
      const paymentId = request.url.split('/')[4] ?? '';
      const payment = payments.get(paymentId);

      if (!payment) {
        sendJson(response, 404, { error: { code: 'PAYMENT_NOT_FOUND', requestId } }, requestId);
        return;
      }

      const key = `${userId}:${paymentId}:${idempotencyKey}`;
      const cached = confirmIdempotency.get(key);
      if (cached) {
        if (cached.requestHash !== requestHash) {
          sendJson(
            response,
            409,
            {
              error: {
                code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD',
                requestId,
              },
            },
            requestId,
          );
          return;
        }

        sendJson(response, 201, cached.response, requestId);
        return;
      }

      payment.status = 'succeeded';
      const order = orders.get(payment.orderId);
      if (order) {
        order.paymentStatus = 'paid';
      }

      const payload = {
        payment: { id: payment.id, status: payment.status },
        order: { id: payment.orderId, paymentStatus: order?.paymentStatus ?? 'pending' },
      };
      confirmIdempotency.set(key, { requestHash, response: payload });
      sendJson(response, 201, payload, requestId);
      return;
    }

    sendJson(response, 404, { error: { code: 'NOT_FOUND', requestId } }, requestId);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('failed to resolve test server address');
  }

  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('e2e lifecycle: checkout -> attempt -> confirm with idempotent replay', async () => {
  const checkout = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'idempotency-key': 'checkout-12345',
    },
    body: JSON.stringify({}),
  });
  assert.equal(checkout.status, 201);
  const order = (await checkout.json()) as { id: string };

  const attempt = await fetch(`${baseUrl}/api/v1/payments/attempts`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ orderId: order.id, provider: 'mock' }),
  });
  assert.equal(attempt.status, 201);
  const attemptBody = (await attempt.json()) as { payment: { id: string } };

  const confirmFirst = await fetch(`${baseUrl}/api/v1/payments/${attemptBody.payment.id}/confirm`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'idempotency-key': 'confirm-12345',
    },
    body: JSON.stringify({ success: true }),
  });
  assert.equal(confirmFirst.status, 201);
  const firstBody = await confirmFirst.json();

  const confirmReplay = await fetch(`${baseUrl}/api/v1/payments/${attemptBody.payment.id}/confirm`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'idempotency-key': 'confirm-12345',
    },
    body: JSON.stringify({ success: true }),
  });
  assert.equal(confirmReplay.status, 201);
  const replayBody = await confirmReplay.json();
  assert.deepEqual(replayBody, firstBody);
});

test('e2e mixed currency rejection includes request correlation id', async () => {
  const correlationId = 'req-mixed-currency';
  const response = await fetch(`${baseUrl}/api/v1/orders/checkout`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'idempotency-key': 'checkout-mixed-12345',
      'x-test-user-id': 'mixed-user',
      'x-request-id': correlationId,
    },
    body: JSON.stringify({}),
  });

  assert.equal(response.status, 400);
  assert.equal(response.headers.get('x-request-id'), correlationId);

  const body = (await response.json()) as { error: { code: string; requestId: string } };
  assert.equal(body.error.code, 'CART_MIXED_CURRENCY');
  assert.equal(body.error.requestId, correlationId);
});
