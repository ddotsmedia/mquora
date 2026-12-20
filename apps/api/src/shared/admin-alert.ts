import * as webpush from 'web-push';
import { mailConfigured, sendMail } from './mailer';
import { sharedPrisma } from './prisma';
import { getVapidKeys } from './vapid';

// Tells every admin about something that needs them: a phone push to each device they enabled, and an email
// when SMTP is set up. It never throws, so a failed alert cannot break the request that raised it.
// The in-app list (AdminNotification) is written by the caller.
const EMAIL_EVERY_MS = 2 * 60 * 1000;
const lastEmail = new Map<string, number>();
let vapidReady = false;

export async function alertAdmins(title: string, body: string, link: string): Promise<void> {
  try {
    const admins = await sharedPrisma.user.findMany({
      where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] }, deletedAt: null },
      select: { id: true, email: true },
    });
    if (admins.length === 0) return;

    const keys = getVapidKeys();
    if (keys) {
      if (!vapidReady) {
        webpush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
        vapidReady = true;
      }
      const subs = await sharedPrisma.notificationSubscription.findMany({
        where: { userId: { in: admins.map((a: { id: string }) => a.id) }, isActive: true },
        select: { id: true, endpoint: true, p256dh: true, auth: true },
      });
      // One tag per title: a burst of the same alert replaces the earlier one on the phone instead of piling up.
      const payload = JSON.stringify({ title, body, icon: '/favicon.ico', badge: '/favicon.ico', tag: `admin-${title}`, data: { url: link } });
      await Promise.all(
        subs.map((s: { id: string; endpoint: string; p256dh: string; auth: string }) =>
          webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload).catch(async (err: { statusCode?: number }) => {
            // 404 and 410 mean the device unsubscribed or the browser dropped it.
            if (err?.statusCode === 404 || err?.statusCode === 410) {
              await sharedPrisma.notificationSubscription.update({ where: { id: s.id }, data: { isActive: false } }).catch(() => undefined);
            }
          }),
        ),
      );
    }

    if (mailConfigured()) {
      const now = Date.now();
      if (now - (lastEmail.get(title) ?? 0) >= EMAIL_EVERY_MS) {
        lastEmail.set(title, now);
        const base = (process.env.SITE_URL || process.env.NEXTAUTH_URL || 'https://askvyo.com').replace(/\/$/, '');
        for (const a of admins) {
          await sendMail(a.email, `[askvyo admin] ${title}`, `${body}\n\n${base}${link}`).catch((e) => console.error('[admin-alert] email failed', e));
        }
      }
    }
  } catch (err) {
    console.error('[admin-alert] failed', err);
  }
}
