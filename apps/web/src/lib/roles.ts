// Role helpers for the web app. Keep in sync with apps/api/src/shared/roles.ts.
export const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'];
export const STAFF_ROLES = ['ADMIN', 'SUPER_ADMIN', 'COMMUNITY_MODERATOR'];

export const isAdminRole = (role?: string | null) => !!role && ADMIN_ROLES.includes(role);
export const isSuperAdminRole = (role?: string | null) => role === 'SUPER_ADMIN';
export const isStaffRole = (role?: string | null) => !!role && STAFF_ROLES.includes(role);
