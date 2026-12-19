-- New sign-ups and new questions wait for admin approval. Turned on explicitly in case a setting
-- was switched off; a super admin can change either one in Site settings afterwards.
INSERT INTO "SystemSetting" ("id", "key", "value", "updatedAt")
VALUES
  ('set_reg_require_approval', 'registration.requireApproval', 'true'::jsonb, now()),
  ('set_posts_require_approval', 'posts.requireApproval', 'true'::jsonb, now())
ON CONFLICT ("key") DO UPDATE SET "value" = 'true'::jsonb, "updatedAt" = now();
