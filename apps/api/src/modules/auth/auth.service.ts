import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { refreshTokens, roles, userRoles, users } from '@repo/db';
import type { LoginInput, RegisterInput } from '@repo/validation';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'node:crypto';

import { mapDatabaseConstraintError } from '../common/database-error.util';
import { DatabaseService } from '../database/database.service';
import { getJwtRefreshExpiresIn, getJwtRefreshSecret } from './jwt.config';

type Uuid = `${string}-${string}-${string}-${string}-${string}`;

type RefreshTokenPayload = {
  sub: string;
  jti: string;
  tokenType: 'refresh';
  exp: number;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async register(input: RegisterInput) {
    try {
      const existing = await this.databaseService.db.query.users.findFirst({ where: eq(users.email, input.email) });
      if (existing) {
        throw new BadRequestException({ code: 'EMAIL_TAKEN', message: 'Email is already registered' });
      }

      const passwordHash = await bcrypt.hash(input.password, 10);
      const [createdUser] = await this.databaseService.db
        .insert(users)
        .values({
          email: input.email,
          passwordHash,
          firstName: input.firstName,
          lastName: input.lastName,
        })
        .returning({ id: users.id, email: users.email });

      if (!createdUser) {
        throw new BadRequestException({ code: 'USER_CREATE_FAILED', message: 'Unable to create user' });
      }

      const customerRole = await this.databaseService.db.query.roles.findFirst({ where: eq(roles.name, 'customer') });
      if (!customerRole) {
        throw new BadRequestException({ code: 'ROLE_NOT_FOUND', message: 'Default customer role not seeded' });
      }

      await this.databaseService.db.insert(userRoles).values({
        userId: createdUser.id,
        roleId: customerRole.id,
      });

      return this.issueTokenPair(createdUser.id, createdUser.email, ['customer']);
    } catch (error) {
      const mapped = mapDatabaseConstraintError(error, {
        unique: {
          users_email_unique: { code: 'EMAIL_TAKEN', message: 'Email is already registered' },
        },
        foreignKey: {
          user_roles_role_id_roles_id_fk: { code: 'ROLE_NOT_FOUND', message: 'Default customer role not seeded' },
        },
      });

      if (mapped) {
        throw mapped;
      }

      throw error;
    }
  }

  async login(input: LoginInput) {
    const user = await this.databaseService.db.query.users.findFirst({ where: eq(users.email, input.email) });
    if (!user) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' });
    }

    if (!user.isActive) {
      throw new UnauthorizedException({ code: 'USER_INACTIVE', message: 'User account is inactive' });
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' });
    }

    const rolesForUser = await this.databaseService.db
      .select({ role: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, user.id));

    return this.issueTokenPair(
      user.id,
      user.email,
      rolesForUser.map((item) => item.role),
    );
  }

  async refresh(input: { refreshToken: string }) {
    const payload = this.verifyRefreshToken(input.refreshToken);

    return this.databaseService.db.transaction(async (tx) => {
      const existing = await tx.query.refreshTokens.findFirst({ where: eq(refreshTokens.id, payload.jti) });
      if (!existing || existing.userId !== payload.sub) {
        throw new UnauthorizedException({ code: 'REFRESH_TOKEN_INVALID', message: 'Refresh token is invalid' });
      }

      const now = new Date();
      if (existing.expiresAt <= now) {
        throw new UnauthorizedException({ code: 'REFRESH_TOKEN_EXPIRED', message: 'Refresh token has expired' });
      }

      if (existing.revokedAt || existing.replacedByTokenId) {
        await tx
          .update(refreshTokens)
          .set({ revokedAt: now, updatedAt: now })
          .where(eq(refreshTokens.familyId, existing.familyId));
        throw new UnauthorizedException({ code: 'REFRESH_TOKEN_REUSED', message: 'Refresh token has already been used' });
      }

      if (existing.tokenHash !== this.hashToken(input.refreshToken)) {
        await tx
          .update(refreshTokens)
          .set({ revokedAt: now, updatedAt: now })
          .where(eq(refreshTokens.familyId, existing.familyId));
        throw new UnauthorizedException({ code: 'REFRESH_TOKEN_INVALID', message: 'Refresh token is invalid' });
      }

      const user = await tx.query.users.findFirst({ where: eq(users.id, payload.sub) });
      if (!user || !user.isActive) {
        throw new UnauthorizedException({ code: 'USER_INACTIVE', message: 'User account is inactive' });
      }

      const roleRows = await tx
        .select({ role: roles.name })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(eq(userRoles.userId, user.id));
      const roleNames = roleRows.map((item) => item.role);

      const tokenPair = this.createTokenPair(user.id, user.email, roleNames, existing.familyId as Uuid);

      await tx
        .insert(refreshTokens)
        .values({
          id: tokenPair.refreshTokenId,
          userId: user.id,
          familyId: existing.familyId,
          tokenHash: this.hashToken(tokenPair.refreshToken),
          expiresAt: tokenPair.refreshTokenExpiresAt,
        });

      await tx
        .update(refreshTokens)
        .set({
          revokedAt: now,
          replacedByTokenId: tokenPair.refreshTokenId,
          updatedAt: now,
        })
        .where(eq(refreshTokens.id, existing.id));

      return {
        accessToken: tokenPair.accessToken,
        refreshToken: tokenPair.refreshToken,
        user: {
          id: user.id,
          email: user.email,
          roles: roleNames,
        },
      };
    });
  }

  private async issueTokenPair(userId: string, email: string, roleNames: string[]) {
    const tokenPair = this.createTokenPair(userId, email, roleNames);

    await this.databaseService.db.insert(refreshTokens).values({
      id: tokenPair.refreshTokenId,
      userId,
      familyId: tokenPair.familyId,
      tokenHash: this.hashToken(tokenPair.refreshToken),
      expiresAt: tokenPair.refreshTokenExpiresAt,
    });

    return {
      accessToken: tokenPair.accessToken,
      refreshToken: tokenPair.refreshToken,
      user: {
        id: userId,
        email,
        roles: roleNames,
      },
    };
  }

  private createTokenPair(userId: string, email: string, roleNames: string[], familyId: Uuid = randomUUID()) {
    const refreshTokenId = randomUUID();
    const accessToken = this.jwtService.sign({ sub: userId, email, roles: roleNames, tokenType: 'access' });
    const refreshToken = this.jwtService.sign(
      {
        sub: userId,
        jti: refreshTokenId,
        tokenType: 'refresh',
      },
      {
        secret: getJwtRefreshSecret(),
        expiresIn: getJwtRefreshExpiresIn(),
      },
    );
    const refreshPayload = this.verifyRefreshToken(refreshToken);

    return {
      familyId,
      refreshTokenId,
      accessToken,
      refreshToken,
      refreshTokenExpiresAt: new Date(refreshPayload.exp * 1000),
    };
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private verifyRefreshToken(token: string) {
    try {
      const payload = this.jwtService.verify<RefreshTokenPayload>(token, {
        secret: getJwtRefreshSecret(),
      });

      if (payload.tokenType !== 'refresh' || !payload.jti) {
        throw new UnauthorizedException({ code: 'REFRESH_TOKEN_INVALID', message: 'Refresh token is invalid' });
      }

      return payload;
    } catch {
      throw new UnauthorizedException({ code: 'REFRESH_TOKEN_INVALID', message: 'Refresh token is invalid' });
    }
  }
}
