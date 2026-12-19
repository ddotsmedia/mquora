-- The deploy-time fix-admin-approval script used to reset the role to ADMIN. It now keeps SUPER_ADMIN; promote the owner once more.
UPDATE "User" SET "role" = 'SUPER_ADMIN' WHERE lower("email") = 'admin@askvyo.com' AND "deletedAt" IS NULL AND "role" <> 'SUPER_ADMIN';
