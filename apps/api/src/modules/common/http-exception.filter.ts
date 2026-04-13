import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Request, Response } from 'express';
import { ZodError } from 'zod';

import { ErrorMonitoringService } from './error-monitoring.service';
import { getRequestId } from './request-observability';

type ErrorResponse = {
  error: {
    code: string;
    message: string;
    details?: unknown;
    path: string;
    timestamp: string;
    requestId?: string;
  };
};

@Catch()
@Injectable()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly errorMonitoringService: ErrorMonitoringService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const requestId = getRequestId(request);

    if (exception instanceof ZodError) {
      const payload: ErrorResponse = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: exception.issues,
          path: request.url,
          timestamp: new Date().toISOString(),
          requestId,
        },
      };
      response.status(HttpStatus.BAD_REQUEST).json(payload);
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const normalized = typeof body === 'object' && body !== null ? body : { message: String(body) };
      const payload: ErrorResponse = {
        error: {
          code: String((normalized as { code?: string }).code ?? this.codeFromStatus(status)),
          message: String((normalized as { message?: string }).message ?? 'Unexpected error'),
          details: (normalized as { details?: unknown }).details,
          path: request.url,
          timestamp: new Date().toISOString(),
          requestId,
        },
      };

      if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
        this.errorMonitoringService?.captureException(exception, {
          requestId,
          path: request.url,
          statusCode: status,
        });
      }

      response.status(status).json(payload);
      return;
    }

    const payload: ErrorResponse = {
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
        path: request.url,
        timestamp: new Date().toISOString(),
        requestId,
      },
    };

    this.errorMonitoringService?.captureException(exception, {
      requestId,
      path: request.url,
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    });

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(payload);
  }

  private codeFromStatus(status: number) {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      default:
        return 'HTTP_ERROR';
    }
  }
}
