import ms from 'ms';

import { getJwtRefreshExpiresIn } from './jwt.config';

type SameSite = 'lax' | 'strict' | 'none';

const parseBoolean = (value: string | undefined, fallback: boolean) => {
  if (value === undefined) return fallback;
  return value.toLowerCase() === 'true';
};

const parseOptionalString = (value: string | undefined) => {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
};

const parseSameSite = (value: string | undefined): SameSite => {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'strict' || normalized === 'none') {
    return normalized;
  }
  return 'lax';
};

const resolveMaxAgeMs = () => {
  const configured = process.env.AUTH_REFRESH_COOKIE_MAX_AGE_MS;
  if (configured) {
    const parsed = Number(configured);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }

  const fromJwt = ms(getJwtRefreshExpiresIn());
  if (typeof fromJwt === 'number' && Number.isFinite(fromJwt) && fromJwt > 0) {
    return fromJwt;
  }

  return 7 * 24 * 60 * 60 * 1000;
};

export const getRefreshCookieConfig = () => ({
  name: process.env.AUTH_REFRESH_COOKIE_NAME ?? 'refresh_token',
  path: process.env.AUTH_REFRESH_COOKIE_PATH ?? '/api/v1/auth',
  domain: parseOptionalString(process.env.AUTH_REFRESH_COOKIE_DOMAIN),
  secure: parseBoolean(process.env.AUTH_REFRESH_COOKIE_SECURE, false),
  sameSite: parseSameSite(process.env.AUTH_REFRESH_COOKIE_SAME_SITE),
  maxAgeMs: resolveMaxAgeMs(),
});

export const getCookieValue = (cookieHeader: string | undefined, name: string) => {
  if (!cookieHeader) {
    return null;
  }

  for (const segment of cookieHeader.split(';')) {
    const [rawKey, ...rest] = segment.trim().split('=');
    if (!rawKey || rawKey !== name) continue;
    return decodeURIComponent(rest.join('='));
  }

  return null;
};
