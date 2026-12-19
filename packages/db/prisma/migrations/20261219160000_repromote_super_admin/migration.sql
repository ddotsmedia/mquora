-- Re-promote the owner account (case-insensitive); an earlier admin reset could have set it back to ADMIN.
UPDATE "User" SET "role" = 'SUPER_ADMIN' WHERE lower("email") = 'admin@askvyo.com' AND "deletedAt" IS NULL AND "role" <> 'SUPER_ADMIN';
