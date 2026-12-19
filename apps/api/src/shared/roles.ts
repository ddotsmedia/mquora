// Admin-level roles. SUPER_ADMIN can do everything ADMIN can, plus assign roles.
export const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'] as const;
export const STAFF_ROLES = ['ADMIN', 'SUPER_ADMIN', 'COMMUNITY_MODERATOR'] as const;

export const isAdminRole = (role?: string | null) => !!role && (ADMIN_ROLES as readonly string[]).includes(role);
export const isSuperAdminRole = (role?: string | null) => role === 'SUPER_ADMIN';
