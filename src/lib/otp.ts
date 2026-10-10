// Server-side OTP storage with expiry.
// Stored in the database (not in memory) so codes survive across Vercel serverless instances.

import crypto from 'crypto';
import prisma from '@/lib/db';

export type OtpPurpose = 'register' | 'reset' | 'reset-verified' | 'checkout';

export interface PendingRegistration {
  name: string;
  email: string;
  hashedPassword: string;
}

export interface OtpEntry {
  purpose: OtpPurpose;
  pendingData?: PendingRegistration;
}

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 3;

function hashOtp(key: string, otp: string) {
  const secret = process.env.SESSION_SECRET || 'otp-dev-secret';
  return crypto.createHmac('sha256', secret).update(`${key}:${otp}`).digest('hex');
}

function safeEqual(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Store an OTP for the given email/purpose. Replaces any previous code.
 * If `otp` is omitted a random 6-digit code is generated.
 */
export async function generateOtp(
  email: string,
  purpose: OtpPurpose,
  pendingData?: PendingRegistration,
  otp: string = String(crypto.randomInt(100000, 1000000))
): Promise<string> {
  const key = `${email}:${purpose}`;
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  // Opportunistic cleanup of expired codes
  prisma.verificationCode.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {});

  await prisma.verificationCode.upsert({
    where: { key },
    update: { codeHash: hashOtp(key, otp), attempts: 0, expiresAt, data: (pendingData as any) ?? undefined },
    create: { key, codeHash: hashOtp(key, otp), attempts: 0, expiresAt, data: (pendingData as any) ?? undefined },
  });

  return otp;
}

/**
 * Verify an OTP. Returns the stored entry data on success, null on failure.
 * The code is consumed (deleted) on success or after too many wrong attempts.
 */
export async function verifyStoredOtp(
  email: string,
  otp: string,
  purpose: OtpPurpose
): Promise<OtpEntry | null> {
  const key = `${email}:${purpose}`;
  const entry = await prisma.verificationCode.findUnique({ where: { key } });

  if (!entry) return null;
  if (entry.expiresAt < new Date()) {
    await prisma.verificationCode.delete({ where: { key } }).catch(() => {});
    return null;
  }

  // Count the attempt atomically before checking, so parallel guesses can't bypass the limit
  const updated = await prisma.verificationCode.update({
    where: { key },
    data: { attempts: { increment: 1 } },
  });

  if (updated.attempts > MAX_ATTEMPTS) {
    await prisma.verificationCode.delete({ where: { key } }).catch(() => {});
    return null;
  }

  if (!safeEqual(entry.codeHash, hashOtp(key, otp))) return null;

  // Valid — consume the OTP. deleteMany so a concurrent consumer can't use it twice.
  const deleted = await prisma.verificationCode.deleteMany({ where: { key } });
  if (deleted.count === 0) return null;

  return {
    purpose,
    pendingData: (entry.data as unknown as PendingRegistration) ?? undefined,
  };
}
