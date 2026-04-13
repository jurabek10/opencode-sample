import { Injectable, NotFoundException } from '@nestjs/common';
import { roles, userRoles, users } from '@repo/db';
import { eq } from 'drizzle-orm';

import { DatabaseService } from '../database/database.service';

@Injectable()
export class UsersService {
  constructor(private readonly databaseService: DatabaseService) {}

  async me(userId: string) {
    const user = await this.databaseService.db.query.users.findFirst({ where: eq(users.id, userId) });
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found' });
    }

    const roleRows = await this.databaseService.db
      .select({ role: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, userId));

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roles: roleRows.map((row) => row.role),
      createdAt: user.createdAt,
    };
  }

  async listUsers() {
    const userRows = await this.databaseService.db.select().from(users);

    return Promise.all(
      userRows.map(async (user) => {
        const roleRows = await this.databaseService.db
          .select({ role: roles.name })
          .from(userRoles)
          .innerJoin(roles, eq(userRoles.roleId, roles.id))
          .where(eq(userRoles.userId, user.id));
        return {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          isActive: user.isActive,
          roles: roleRows.map((row) => row.role),
        };
      }),
    );
  }
}
