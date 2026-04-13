import type { StringValue } from 'ms';

const JWT_SECRET_ENV = 'JWT_SECRET';
const JWT_REFRESH_SECRET_ENV = 'JWT_REFRESH_SECRET';

export const getJwtSecret = () => {
  const secret = process.env[JWT_SECRET_ENV];
  if (!secret) {
    throw new Error(`${JWT_SECRET_ENV} is required`);
  }
  return secret;
};

export const getJwtExpiresIn = () => (process.env.JWT_EXPIRES_IN ?? '1h') as StringValue;

export const getJwtRefreshSecret = () => {
  const secret = process.env[JWT_REFRESH_SECRET_ENV];
  if (!secret) {
    throw new Error(`${JWT_REFRESH_SECRET_ENV} is required`);
  }
  return secret;
};

export const getJwtRefreshExpiresIn = () => (process.env.JWT_REFRESH_EXPIRES_IN ?? '7d') as StringValue;
