import { BadRequestException, ConflictException, type HttpException } from '@nestjs/common';

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const CHECK_VIOLATION = '23514';

type ConstraintErrorDetails = {
  code: string;
  message: string;
};

type ConstraintErrorMap = Record<string, ConstraintErrorDetails>;

type ConstraintMaps = {
  unique?: ConstraintErrorMap;
  foreignKey?: ConstraintErrorMap;
  check?: ConstraintErrorMap;
};

type PostgresLikeError = {
  code?: string;
  constraint?: string;
};

const isPostgresLikeError = (error: unknown): error is PostgresLikeError =>
  typeof error === 'object' && error !== null && ('code' in error || 'constraint' in error);

export const mapDatabaseConstraintError = (error: unknown, maps: ConstraintMaps): HttpException | null => {
  if (!isPostgresLikeError(error) || !error.code) {
    return null;
  }

  if (error.code === UNIQUE_VIOLATION) {
    const details = (error.constraint && maps.unique?.[error.constraint]) || {
      code: 'UNIQUE_CONSTRAINT_VIOLATION',
      message: 'Duplicate value violates unique constraint',
    };
    return new ConflictException(details);
  }

  if (error.code === FOREIGN_KEY_VIOLATION) {
    const details = (error.constraint && maps.foreignKey?.[error.constraint]) || {
      code: 'FK_CONSTRAINT_VIOLATION',
      message: 'Referenced resource does not exist',
    };
    return new BadRequestException(details);
  }

  if (error.code === CHECK_VIOLATION) {
    const details = (error.constraint && maps.check?.[error.constraint]) || {
      code: 'CHECK_CONSTRAINT_VIOLATION',
      message: 'Request violates database check constraint',
    };
    return new BadRequestException(details);
  }

  return null;
};
