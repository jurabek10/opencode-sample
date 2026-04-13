import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { createDb, type Database } from '@repo/db';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly databaseUrl = process.env.DATABASE_URL;

  private readonly ctx = this.databaseUrl ? createDb(this.databaseUrl) : null;

  get db(): Database {
    if (!this.ctx) {
      throw new Error('DATABASE_URL is required');
    }
    return this.ctx.db;
  }

  async onModuleDestroy() {
    await this.ctx?.client.end();
  }
}
