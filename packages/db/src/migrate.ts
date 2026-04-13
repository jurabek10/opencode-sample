import { config } from 'dotenv';
import { migrate } from 'drizzle-orm/postgres-js/migrator';

import { createDb } from './index';

config({ path: '../../.env' });

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required');
}

const { db, client } = createDb(databaseUrl);

await migrate(db, { migrationsFolder: './drizzle' });
await client.end();

console.log('Migrations applied successfully');
