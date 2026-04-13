import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import * as schema from './schema';

export * from './schema';

export const createDb = (databaseUrl: string) => {
  const client = postgres(databaseUrl, { prepare: false });
  const db = drizzle(client, { schema });
  return { db, client };
};

export type Database = ReturnType<typeof createDb>['db'];
