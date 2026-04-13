import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';

export const DEFAULT_REQUEST_ID_HEADER = 'x-request-id';

export type RequestWithContext = Request & {
  requestId?: string;
};

const asHeaderValue = (value: string | string[] | undefined) => {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
};

export const getRequestId = (request: Request) => (request as RequestWithContext).requestId;

const writeStructuredLog = (payload: Record<string, unknown>) => {
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(payload));
};

export const registerRequestObservability = (app: INestApplication) => {
  const requestIdHeader = (process.env.REQUEST_ID_HEADER ?? DEFAULT_REQUEST_ID_HEADER).toLowerCase();

  app.use((request: Request, response: Response, next: NextFunction) => {
    const incomingRequestId = asHeaderValue(request.headers[requestIdHeader]);
    const requestId = incomingRequestId && incomingRequestId.trim().length > 0 ? incomingRequestId : randomUUID();

    (request as RequestWithContext).requestId = requestId;
    response.setHeader(DEFAULT_REQUEST_ID_HEADER, requestId);

    next();
  });

  app.use((request: Request, response: Response, next: NextFunction) => {
    const startedAt = performance.now();
    response.on('finish', () => {
      writeStructuredLog({
        level: response.statusCode >= 500 ? 'error' : 'info',
        event: 'http_request_completed',
        requestId: getRequestId(request),
        method: request.method,
        path: request.originalUrl,
        statusCode: response.statusCode,
        durationMs: Number((performance.now() - startedAt).toFixed(2)),
        ip: request.ip,
        userAgent: request.get('user-agent') ?? null,
      });
    });

    next();
  });
};
