import { mailConfigured, sendMail } from './mailer';
import { sharedPrisma } from './prisma';

// Tells a member about a decision on their account or question: an in-app notice (type MODERATION, which
// cannot be switched off) and, when SMTP is set up, an email. It never throws, so a failed notice cannot
// undo the decision that caused it. Pass inApp: false when the member cannot sign in (a rejected account).
export async function noticeUser(opts: {
  userId: string;
  email?: string | null;
  title: string;
  body: string;
  link?: string;
  inApp?: boolean;
}): Promise<void> {
  try {
    if (opts.inApp !== false) {
      await sharedPrisma.notification.create({
        data: { userId: opts.userId, type: 'MODERATION', title: opts.title, body: opts.body, link: opts.link ?? null },
      });
    }
  } catch (err) {
    console.error('[user-notice] in-app failed', err);
  }
  try {
    if (opts.email && mailConfigured()) {
      const base = (process.env.SITE_URL || process.env.NEXTAUTH_URL || 'https://askvyo.com').replace(/\/$/, '');
      await sendMail(opts.email, `askvyo: ${opts.title}`, `${opts.body}${opts.link ? `\n\n${base}${opts.link}` : ''}\n\naskvyo`);
    }
  } catch (err) {
    console.error('[user-notice] email failed', err);
  }
}
