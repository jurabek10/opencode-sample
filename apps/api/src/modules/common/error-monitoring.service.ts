import { Injectable } from '@nestjs/common';

type ErrorContext = {
  requestId?: string;
  path?: string;
  statusCode?: number;
};

@Injectable()
export class ErrorMonitoringService {
  private readonly dsn = process.env.ERROR_MONITOR_DSN ?? '';

  captureException(error: unknown, context: ErrorContext) {
    if (!this.dsn) {
      return;
    }

    const payload = {
      event: 'error_monitoring_hook',
      provider: 'custom',
      dsnConfigured: true,
      requestId: context.requestId ?? null,
      path: context.path ?? null,
      statusCode: context.statusCode ?? null,
      error: this.serializeError(error),
      timestamp: new Date().toISOString(),
    };

    // eslint-disable-next-line no-console
    console.error(JSON.stringify(payload));
  }

  private serializeError(error: unknown) {
    if (error instanceof Error) {
      return {
        name: error.name,
        message: error.message,
        stack: error.stack,
      };
    }

    return {
      name: 'UnknownError',
      message: typeof error === 'string' ? error : 'Unknown error',
    };
  }
}
