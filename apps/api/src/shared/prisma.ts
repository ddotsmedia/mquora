import { PrismaClient } from '@prisma/client';

// One Prisma client (and one connection pool) per process. Services used to create their own,
// which exhausted Postgres max_connections.
export const sharedPrisma = new PrismaClient();
