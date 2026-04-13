import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';

type Bucket = {
  count: number;
  resetAtMs: number;
};

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly windowMs = Number(process.env.AUTH_RATE_LIMIT_WINDOW_SECONDS ?? 60) * 1000;
  private readonly maxRequests = Number(process.env.AUTH_RATE_LIMIT_MAX ?? 10);
  private readonly buckets = new Map<string, Bucket>();

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    const now = Date.now();

    if (this.buckets.size > 10_000) {
      for (const [key, bucket] of this.buckets.entries()) {
        if (bucket.resetAtMs <= now) {
          this.buckets.delete(key);
        }
      }
    }

    const sourceIp = request.ip ?? request.socket.remoteAddress ?? 'unknown';
    const routePath = request.route?.path ?? request.path;
    const key = `${sourceIp}:${request.method}:${routePath}`;

    const current = this.buckets.get(key);
    if (!current || current.resetAtMs <= now) {
      this.buckets.set(key, {
        count: 1,
        resetAtMs: now + this.windowMs,
      });
      return true;
    }

    if (current.count >= this.maxRequests) {
      throw new HttpException({
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many auth attempts. Try again later.',
      }, HttpStatus.TOO_MANY_REQUESTS);
    }

    current.count += 1;
    return true;
  }
}
