/** Emails are compared without case: Bob@x.com and bob@x.com are the same mailbox. */
export const normalizeEmail = (email: string): string => String(email ?? '').trim().toLowerCase();

/** Prisma filter that matches an email whatever its case (older rows may be stored mixed-case). */
export const emailEquals = (email: string) => ({ equals: normalizeEmail(email), mode: 'insensitive' as const });
