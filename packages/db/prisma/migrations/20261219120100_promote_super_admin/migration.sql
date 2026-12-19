-- A new enum value cannot be used in the transaction that adds it, so this is a separate migration.
UPDATE "User" SET "role" = 'SUPER_ADMIN' WHERE "email" = 'admin@askvyo.com' AND "deletedAt" IS NULL;
