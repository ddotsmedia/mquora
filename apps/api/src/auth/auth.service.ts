import { Injectable, BadRequestException, ForbiddenException, HttpException, HttpStatus, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { isBanned } from '../shared/ban';
import { decryptSecret, encryptSecret, matchTotp, newBackupCodes, newTotpSecret, normalizeBackupCode, otpauthUri } from './totp';
import { sendMail } from '../shared/mailer';
import { alertAdmins } from '../shared/admin-alert';
import { sharedPrisma } from '../shared/prisma';
import { getSetting } from '../shared/settings';
import { STAFF_ROLES } from '../shared/roles';
import { issueTrustedDevice, isTrustedDevice } from '../shared/trusted-device';
import { REREGISTER_AFTER_DAYS } from '../shared/registration';
import { normalizeEmail, emailEquals } from '../shared/email';

// Refresh tokens are 256-bit random values; a fast deterministic hash is enough to look them up.
const hashToken = (raw: string) => createHash('sha256').update(raw).digest('hex');

const ACCESS_TTL = '15m';
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// An old refresh token still works for a few minutes after it is swapped. Server-rendered pages cannot save
// the new cookie, so the browser's own session poll (every 2 minutes) must still be able to use the old one.
const ROTATION_GRACE_MS = 5 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;
const LOCK_WINDOW_MS = 15 * 60 * 1000;
const LOCK_AFTER_FAILURES = 8;

@Injectable()
export class AuthService {
  private prisma = sharedPrisma;

  constructor(private jwtService: JwtService) {}

  async register(input: RegisterDto) {
    const dto = { ...input, email: normalizeEmail(input.email) };
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: emailEquals(dto.email) }, { username: dto.username }] },
      select: { id: true, email: true, username: true, isApproved: true, deletedAt: true },
    });
    // A rejected registration can be sent again after a waiting period. Before that, and for any other
    // existing account, the response is the same, so registration cannot be used to enumerate accounts.
    const rejectedLongAgo =
      existing &&
      normalizeEmail(existing.email) === dto.email &&
      !existing.isApproved &&
      existing.deletedAt &&
      Date.now() - existing.deletedAt.getTime() >= REREGISTER_AFTER_DAYS * 24 * 60 * 60 * 1000;
    if (existing && !rejectedLongAgo) {
      return { pending: true, message: 'Registration successful. Your account is awaiting admin approval before you can log in.' };
    }

    const passwordHash = await argon2.hash(dto.password);
    // An unknown or malformed referral code is ignored; sign-up still succeeds.
    const referrer = dto.ref
      ? await this.prisma.user.findUnique({ where: { referralCode: String(dto.ref) }, select: { id: true } })
      : null;
    const requireApproval = await getSetting<boolean>('registration.requireApproval');
    let user: { id: string; email: string; username: string; role: string; displayName: string };
    if (existing && rejectedLongAgo) {
      // Re-open the rejected row: it still owns this email. Keep the old username if the new one is taken.
      const taken = dto.username !== existing.username
        ? await this.prisma.user.findFirst({ where: { username: dto.username, id: { not: existing.id } }, select: { id: true } })
        : null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      user = await (this.prisma as any).user.update({
        where: { id: existing.id },
        data: { displayName: dto.displayName, username: taken ? existing.username : dto.username, passwordHash, deletedAt: null, isApproved: !requireApproval },
        select: { id: true, email: true, username: true, role: true, displayName: true },
      });
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      user = await (this.prisma as any).user.create({
        data: {
          email: dto.email,
          displayName: dto.displayName,
          username: dto.username,
          passwordHash,
          isApproved: !requireApproval,
          profile: { create: {} },
          ...(referrer ? { referredById: referrer.id } : {}),
        },
        select: { id: true, email: true, username: true, role: true, displayName: true },
      });
    }

    // Notify admins about new registration
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (this.prisma as any).adminNotification.create({
      data: {
        type: 'USER_REGISTRATION',
        title: 'New user registration',
        body: `${dto.displayName} (@${dto.username}) registered${requireApproval ? ' and is awaiting approval' : ''}`,
        link: `/admin/users/${user.id}`,
        relatedUserId: user.id,
      },
    });
    void alertAdmins('New user registration', `${dto.displayName} (@${dto.username}) registered${requireApproval ? ' and is awaiting approval' : ''}`, `/admin/users/${user.id}`);

    if (!requireApproval) return { pending: false, message: 'Registration successful. You can log in now.' };
    return { pending: true, message: 'Registration successful. Your account is awaiting admin approval before you can log in.' };
  }

  // Staff accounts only: failed sign-ins and sign-ins are written to the audit log, and too many
  // failures in a short time pause sign-in for that account for a while.
  private async securityEvent(user: { id: string; role: string }, action: string, metadata: Record<string, unknown> = {}) {
    if (!(STAFF_ROLES as readonly string[]).includes(user.role)) return;
    try {
      await this.prisma.auditLog.create({ data: { actorId: user.id, action, targetType: 'USER', targetId: user.id, metadata: metadata as object } });
    } catch {
      // never block sign-in on a log write
    }
  }

  private async assertNotLocked(user: { id: string; role: string }) {
    if (!(STAFF_ROLES as readonly string[]).includes(user.role)) return;
    const failures = await this.prisma.auditLog.count({
      where: { action: 'LOGIN_FAILED', targetId: user.id, createdAt: { gte: new Date(Date.now() - LOCK_WINDOW_MS) } },
    });
    if (failures >= LOCK_AFTER_FAILURES) {
      throw new HttpException('Too many failed sign-in attempts. Try again in 15 minutes.', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  async login(dto: LoginDto) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user = await (this.prisma as any).user.findFirst({ where: { email: emailEquals(dto.email) } }) as any;
    if (!user || !user.passwordHash) throw new UnauthorizedException('Invalid credentials');
    if (user.deletedAt) throw new UnauthorizedException('Account deleted');
    await this.assertNotLocked(user);

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      await this.securityEvent(user, 'LOGIN_FAILED', { reason: 'password' });
      throw new UnauthorizedException('Invalid credentials');
    }
    if (!user.isApproved) throw new ForbiddenException('Your account is awaiting admin approval. Please try again later.');
    if (isBanned(user)) {
      const until = user.bannedUntil ? ` until ${user.bannedUntil.toISOString().slice(0, 10)}` : ' permanently';
      throw new ForbiddenException(`Account is suspended${until}`);
    }

    // A trusted device (a code was entered on it within the last 30 days) skips the 2FA code.
    const trusted = !!user.totpEnabledAt && isTrustedDevice(user, dto.deviceToken);
    let trustedDevice: { token: string; maxAgeMs: number } | undefined;
    if (user.totpEnabledAt && !trusted) {
      const code = (dto.totp ?? '').trim();
      if (!code) throw new UnauthorizedException('TWO_FACTOR_REQUIRED');
      if (!(await this.consumeSecondFactor(user, code))) {
        await this.securityEvent(user, 'LOGIN_FAILED', { reason: 'two_factor' });
        throw new UnauthorizedException('INVALID_TWO_FACTOR_CODE');
      }
      if (dto.rememberDevice) trustedDevice = issueTrustedDevice(user);
    }
    await this.securityEvent(user, 'STAFF_LOGIN', { twoFactor: !!user.totpEnabledAt, trustedDevice: trusted });

    const tokens = await this.generateTokens(user.id);
    return {
      ...tokens,
      ...(trustedDevice ? { trustedDevice } : {}),
      user: { id: user.id, email: user.email, username: user.username, displayName: user.displayName, role: user.role },
    };
  }

  /**
   * Accepts a current authenticator code (once per time step) or an unused backup code (once ever).
   * Each use is claimed with a conditional write, so two concurrent requests cannot both succeed.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async consumeSecondFactor(user: any, code: string): Promise<boolean> {
    if (/^\d{6}$/.test(code) && user.totpSecret) {
      let secret: string;
      try {
        secret = decryptSecret(user.totpSecret);
      } catch {
        return false;
      }
      const step = matchTotp(secret, code, user.totpLastStep ?? null);
      if (step === null) return false;
      const claimed = await this.prisma.user.updateMany({
        where: { id: user.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
        data: { totpLastStep: step },
      });
      return claimed.count === 1;
    }

    const hash = hashToken(normalizeBackupCode(code));
    if (!(user.totpBackupHashes ?? []).includes(hash)) return false;
    const removed = await this.prisma.$executeRaw`
      UPDATE "User" SET "totpBackupHashes" = array_remove("totpBackupHashes", ${hash})
      WHERE id = ${user.id} AND ${hash} = ANY("totpBackupHashes")`;
    return removed === 1;
  }

  async twoFactorStatus(userId: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user = await (this.prisma as any).user.findUnique({ where: { id: userId }, select: { totpEnabledAt: true, totpBackupHashes: true, role: true } });
    const staff = !!user && (STAFF_ROLES as readonly string[]).includes(user.role);
    return {
      enabled: !!user?.totpEnabledAt,
      backupRemaining: (user?.totpBackupHashes ?? []).length as number,
      required: staff && (await getSetting<boolean>('security.require2faForStaff')),
      staff,
    };
  }

  async twoFactorSetup(userId: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user = await (this.prisma as any).user.findUnique({ where: { id: userId }, select: { email: true, totpEnabledAt: true } });
    if (!user) throw new UnauthorizedException();
    if (user.totpEnabledAt) throw new BadRequestException('Two-factor sign-in is already on');
    const secret = newTotpSecret();
    try {
      await this.prisma.user.update({ where: { id: userId }, data: { totpSecret: encryptSecret(secret), totpLastStep: null } });
    } catch {
      throw new ServiceUnavailableException('Two-factor sign-in is not configured on this server yet');
    }
    return { secret, otpauthUrl: otpauthUri(secret, user.email) };
  }

  async twoFactorEnable(userId: string, code: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user = await (this.prisma as any).user.findUnique({ where: { id: userId } });
    if (!user?.totpSecret || user.totpEnabledAt) throw new BadRequestException('Start two-factor setup first');
    let secret: string;
    try {
      secret = decryptSecret(user.totpSecret);
    } catch {
      throw new ServiceUnavailableException('Two-factor sign-in is not configured on this server yet');
    }
    const step = matchTotp(secret, String(code ?? '').trim(), null);
    if (step === null) throw new BadRequestException('That code is not correct. Check the time on your phone and try again.');
    const backupCodes = newBackupCodes();
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        totpEnabledAt: new Date(),
        totpLastStep: step,
        totpBackupHashes: backupCodes.map((c) => hashToken(normalizeBackupCode(c))),
      },
    });
    await this.securityEventById(userId, 'TWO_FACTOR_ENABLED');
    return { enabled: true, backupCodes };
  }

  async twoFactorDisable(userId: string, password: string, code: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user = await (this.prisma as any).user.findUnique({ where: { id: userId } });
    if (!user?.totpEnabledAt) throw new BadRequestException('Two-factor sign-in is not on');
    if (!user.passwordHash || !(await argon2.verify(user.passwordHash, password ?? ''))) {
      throw new UnauthorizedException('Password is incorrect');
    }
    if (!(await this.consumeSecondFactor(user, String(code ?? '').trim()))) {
      throw new UnauthorizedException('Authentication code is incorrect');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, totpBackupHashes: [] },
    });
    await this.securityEventById(userId, 'TWO_FACTOR_DISABLED');
    return { enabled: false };
  }

  private async securityEventById(userId: string, action: string, metadata: Record<string, unknown> = {}) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
    if (u) await this.securityEvent(u, action, metadata);
  }

  // Replaces the backup codes with a fresh set. Needs the password and a current authenticator code.
  async twoFactorRegenerate(userId: string, password: string, code: string) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user = await (this.prisma as any).user.findUnique({ where: { id: userId } });
    if (!user?.totpEnabledAt) throw new BadRequestException('Two-factor sign-in is not on');
    if (!user.passwordHash || !(await argon2.verify(user.passwordHash, password ?? ''))) {
      throw new UnauthorizedException('Password is incorrect');
    }
    if (!/^\d{6}$/.test(String(code ?? '').trim())) throw new BadRequestException('Enter the 6-digit code from your authenticator app');
    if (!(await this.consumeSecondFactor(user, String(code).trim()))) {
      throw new UnauthorizedException('Authentication code is incorrect');
    }
    const backupCodes = newBackupCodes();
    await this.prisma.user.update({
      where: { id: userId },
      data: { totpBackupHashes: backupCodes.map((c) => hashToken(normalizeBackupCode(c))) },
    });
    await this.securityEventById(userId, 'BACKUP_CODES_REGENERATED');
    return { backupCodes };
  }

  // Signs the user out of every device, this one included.
  async signOutEverywhere(userId: string) {
    const { count } = await this.prisma.session.deleteMany({ where: { userId } });
    await this.securityEventById(userId, 'SIGNED_OUT_EVERYWHERE', { sessions: count });
    return { ok: true, sessions: count };
  }


  // Issues a new access token for a valid refresh token. The refresh token is not rotated, so
  // concurrent server renders that refresh at the same time all succeed.
  // Rotates the refresh token: a new one is issued and the used one stays valid for a short grace
  // window so concurrent server renders that refresh at the same moment do not log the user out.
  async refresh(rawToken: string) {
    const session = await this.prisma.session.findUnique({ where: { tokenHash: hashToken(rawToken) } });
    if (!session || new Date() > session.expiresAt) throw new UnauthorizedException('Invalid refresh token');
    const user = await this.prisma.user.findUnique({
      where: { id: session.userId },
      select: { deletedAt: true, bannedAt: true, bannedUntil: true },
    });
    if (!user || user.deletedAt || isBanned(user)) throw new UnauthorizedException('Session no longer valid');

    const newRaw = randomBytes(32).toString('hex');
    const newSession = await this.prisma.session.create({
      data: { userId: session.userId, tokenHash: hashToken(newRaw), expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
    });
    await this.prisma.session.update({
      where: { id: session.id },
      data: { expiresAt: new Date(Date.now() + ROTATION_GRACE_MS) },
    });
    const accessToken = this.jwtService.sign({ sub: session.userId, sid: newSession.id }, { expiresIn: ACCESS_TTL });
    return { accessToken, refreshToken: newRaw };
  }

  async logout(rawToken: string) {
    await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(rawToken) } });
  }

  // Emails a single-use reset link. Always returns normally so the response never reveals whether the account exists.
  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { email: emailEquals(email), deletedAt: null, isApproved: true, NOT: { passwordHash: null } },
      select: { id: true, email: true, displayName: true },
    });
    if (!user) return;

    const raw = randomBytes(32).toString('hex');
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
      this.prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
      }),
    ]);

    const base = (process.env.NEXTAUTH_URL || process.env.SITE_URL || '').replace(/\/$/, '');
    const link = `${base}/reset-password?token=${raw}`;
    try {
      await sendMail(
        user.email,
        'Reset your askvyo password',
        `Hi ${user.displayName},\n\nUse this link to set a new password. It expires in 30 minutes and can be used once:\n\n${link}\n\nIf you did not ask for this, you can ignore this email. Your password stays the same.`,
      );
    } catch (error) {
      // Logged, not thrown: the caller's response must not depend on delivery.
      console.error('[auth] password reset email failed:', error);
    }
  }

  // Sets a new password from a valid reset token, then signs the user out everywhere.
  async confirmPasswordReset(rawToken: string, newPassword: string) {
    const row = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      select: { id: true, userId: true, expiresAt: true },
    });
    if (!row || row.expiresAt < new Date()) throw new BadRequestException('This reset link is invalid or has expired');

    // Claim the token atomically so two concurrent submissions cannot both succeed.
    const claimed = await this.prisma.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) throw new BadRequestException('This reset link is invalid or has expired');

    const passwordHash = await argon2.hash(newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: row.userId }, data: { passwordHash } }),
      this.prisma.session.deleteMany({ where: { userId: row.userId } }),
      this.prisma.passwordResetToken.deleteMany({ where: { userId: row.userId, usedAt: null } }),
    ]);
    return { ok: true };
  }

  // Revokes the session an access token was issued from, so the token stops working immediately.
  async revokeSession(sessionId: string) {
    await this.prisma.session.deleteMany({ where: { id: sessionId } });
  }

  /** Called by NextAuth after a Google (or other OAuth) sign-in.
   *  Creates the user on first visit; returns tokens like a normal login. */
  async oauthSignin(input: { email: string; name: string; image?: string; provider: string }) {
    const dto = { ...input, email: normalizeEmail(input.email) };
    if (!dto.email) throw new UnauthorizedException('No email from provider');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let user = await (this.prisma as any).user.findFirst({
      where: { email: emailEquals(dto.email) },
    }) as { id: string; email: string; username: string; displayName: string; role: string; deletedAt: Date | null; bannedAt: Date | null; bannedUntil: Date | null; isApproved: boolean } & { passwordHash?: string | null } | null;

    if (!user) {
      // First Google sign-in — create account (auto-approved, no admin notification needed)
      const base = dto.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'user';
      const suffix = Math.random().toString(36).slice(2, 7);
      const username = `${base}${suffix}`;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const requireApproval = await getSetting<boolean>('registration.requireApproval');
      user = await (this.prisma as any).user.create({
        data: {
          email: dto.email,
          displayName: dto.name,
          username,
          isApproved: !requireApproval,
          profile: { create: {} },
        },
        select: { id: true, email: true, username: true, displayName: true, role: true, deletedAt: true, bannedAt: true, bannedUntil: true, isApproved: true },
      }) as typeof user;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (this.prisma as any).adminNotification.create({
        data: {
          type: 'USER_REGISTRATION',
          title: 'New user registration',
          body: `${dto.name} (@${username}) signed up with ${dto.provider}${requireApproval ? ' and is awaiting approval' : ''}`,
          link: `/admin/users/${user!.id}`,
          relatedUserId: user!.id,
        },
      }).catch(() => undefined);
      void alertAdmins('New user registration', `${dto.name} (@${username}) signed up with ${dto.provider}${requireApproval ? ' and is awaiting approval' : ''}`, `/admin/users/${user!.id}`);
      if (!user!.isApproved) {
        throw new ForbiddenException('Your account is awaiting admin approval. Please try again later.');
      }
    } else {
      // An account created with a password has no proof the signer owns the email. Linking a social
      // login to it would let whoever registered that email (and knows the password) share the account
      // with the real owner, so only a provider already linked to the account may sign in.
      if (user.passwordHash) {
        const linked = await this.prisma.identity.findFirst({
          where: { userId: user.id, provider: dto.provider },
          select: { id: true },
        });
        if (!linked) {
          throw new ForbiddenException('An account already exists for this email. Sign in with your password instead.');
        }
      }
      if (user.deletedAt) throw new UnauthorizedException('Account deleted');
      if (isBanned(user)) {
        const until = user.bannedUntil ? ` until ${user.bannedUntil.toISOString().slice(0, 10)}` : ' permanently';
        throw new ForbiddenException(`Account is suspended${until}`);
      }
      // Pending accounts must still be approved by an admin, whichever provider they sign in with.
      if (!user.isApproved) {
        throw new ForbiddenException('Your account is awaiting admin approval. Please try again later.');
      }
    }

    // Record the provider link so later sign-ins with this provider keep working, even after a password is set.
    const providerUserId = `${dto.provider}:${dto.email}`;
    await this.prisma.identity.upsert({
      where: { providerUserId },
      create: { userId: user!.id, provider: dto.provider, providerUserId },
      update: {},
    });

    const tokens = await this.generateTokens(user!.id);
    return {
      ...tokens,
      user: { id: user!.id, email: user!.email, username: user!.username, displayName: user!.displayName, role: user!.role },
    };
  }

  async googleOneTap(credential: string) {
    if (!credential) throw new BadRequestException('credential required');

    // Verify the Google-issued JWT via Google's tokeninfo endpoint (no extra package needed)
    let payload: { email?: string; email_verified?: string | boolean; name?: string; picture?: string; aud?: string };
    try {
      const res = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) throw new UnauthorizedException('Invalid Google credential');
      payload = (await res.json()) as typeof payload;
    } catch {
      throw new UnauthorizedException('Failed to verify Google credential');
    }

    // The token must have been issued to this app. Fails closed when the client ID is not configured,
    // otherwise a Google token minted for any other site could be replayed here.
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) throw new UnauthorizedException('Google sign-in is not configured');
    if (payload.aud !== clientId) {
      throw new UnauthorizedException('Credential audience mismatch');
    }

    if (!payload.email) throw new UnauthorizedException('No email in credential');
    if (String(payload.email_verified) !== 'true') throw new UnauthorizedException('Google email is not verified');

    // Reuse the same OAuth sign-in flow
    return this.oauthSignin({
      email: payload.email,
      name: payload.name || payload.email.split('@')[0],
      image: payload.picture,
      provider: 'google',
    });
  }

  async generateTokens(userId: string) {
    const refreshTokenRaw = randomBytes(32).toString('hex');
    const tokenHash = hashToken(refreshTokenRaw);

    const session = await this.prisma.session.create({
      data: {
        userId,
        tokenHash,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });

    const accessToken = this.jwtService.sign({ sub: userId, sid: session.id }, { expiresIn: ACCESS_TTL });
    return { accessToken, refreshToken: refreshTokenRaw, sessionId: session.id };
  }
}
