import { sharedPrisma } from './prisma';

// True unless the member switched this notice type off. Moderation and system notices cannot be switched off.
export async function typeEnabled(userId: string, type: string): Promise<boolean> {
  if (type === 'MODERATION' || type === 'SYSTEM') return true;
  try {
    const pref = await sharedPrisma.notificationPreference.findUnique({
      where: { userId_type: { userId, type: type as never } },
      select: { enabled: true },
    });
    return pref?.enabled !== false;
  } catch {
    return true;
  }
}
