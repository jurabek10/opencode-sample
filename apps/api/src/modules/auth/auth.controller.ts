import { Body, Controller, Post, Req, Res, UnauthorizedException, UseGuards, UsePipes } from '@nestjs/common';
import { loginSchema, refreshTokenSchema, registerSchema } from '@repo/validation';
import type { Request, Response } from 'express';
import { z } from 'zod';

import { AuthRateLimitGuard } from '../common/auth-rate-limit.guard';
import { Public } from '../common/public.decorator';
import { withZodPipe } from '../common/zod-validation.pipe';
import { getCookieValue, getRefreshCookieConfig } from './auth-cookie.config';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private applyRefreshCookie(response: Response, refreshToken: string) {
    const cookie = getRefreshCookieConfig();
    response.cookie(cookie.name, refreshToken, {
      httpOnly: true,
      secure: cookie.secure,
      sameSite: cookie.sameSite,
      path: cookie.path,
      domain: cookie.domain,
      maxAge: cookie.maxAgeMs,
    });
  }

  private sanitizeAuthPayload(result: { accessToken: string; refreshToken: string; user: { id: string; email: string; roles: string[] } }) {
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Post('register')
  @UseGuards(AuthRateLimitGuard)
  @UsePipes(withZodPipe(registerSchema))
  async register(@Body() body: z.infer<typeof registerSchema>, @Res({ passthrough: true }) response: Response) {
    const result = await this.authService.register(body);
    this.applyRefreshCookie(response, result.refreshToken);
    return this.sanitizeAuthPayload(result);
  }

  @Public()
  @Post('login')
  @UseGuards(AuthRateLimitGuard)
  @UsePipes(withZodPipe(loginSchema))
  async login(@Body() body: z.infer<typeof loginSchema>, @Res({ passthrough: true }) response: Response) {
    const result = await this.authService.login(body);
    this.applyRefreshCookie(response, result.refreshToken);
    return this.sanitizeAuthPayload(result);
  }

  @Public()
  @Post('refresh')
  @UseGuards(AuthRateLimitGuard)
  @UsePipes(withZodPipe(refreshTokenSchema))
  async refresh(
    @Body() body: z.infer<typeof refreshTokenSchema>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const cookie = getRefreshCookieConfig();
    const refreshToken = body.refreshToken ?? getCookieValue(request.headers.cookie, cookie.name);
    if (!refreshToken) {
      throw new UnauthorizedException({ code: 'REFRESH_TOKEN_INVALID', message: 'Refresh token is invalid' });
    }

    const result = await this.authService.refresh({ refreshToken });
    this.applyRefreshCookie(response, result.refreshToken);
    return this.sanitizeAuthPayload(result);
  }
}
