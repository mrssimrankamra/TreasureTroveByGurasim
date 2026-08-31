// Server-side OTP storage with expiry
// In-memory store — works for single-instance deployments (Vercel serverless)

interface OtpEntry {
  otp: string;
  expiresAt: number;
  purpose: 'register' | 'reset';
  attempts: number;
  pendingData?: {
    name: string;
    email: string;
    hashedPassword: string;
  };
}

// Map: email → OtpEntry
const otpStore = new Map<string, OtpEntry>();

// Clean up expired entries periodically
function cleanExpired() {
  const now = Date.now();
  for (const [key, entry] of otpStore.entries()) {
    if (entry.expiresAt < now) {
      otpStore.delete(key);
    }
  }
}

/**
 * Generate a random 6-digit OTP and store it server-side.
 * OTP expires after 10 minutes.
 */
export function generateOtp(
  email: string,
  purpose: 'register' | 'reset',
  pendingData?: { name: string; email: string; hashedPassword: string }
): string {
  cleanExpired();

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  otpStore.set(`${email}:${purpose}`, {
    otp,
    expiresAt,
    purpose,
    attempts: 0,
    pendingData,
  });

  return otp;
}

/**
 * Verify an OTP. Returns the stored entry data on success, null on failure.
 * OTP is consumed (deleted) on successful verification.
 */
export function verifyStoredOtp(
  email: string,
  otp: string,
  purpose: 'register' | 'reset'
): OtpEntry | null {
  cleanExpired();

  const key = `${email}:${purpose}`;
  const entry = otpStore.get(key);

  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    otpStore.delete(key);
    return null;
  }
  
  entry.attempts += 1;
  
  if (entry.attempts > 3) {
    otpStore.delete(key);
    return null; // Too many attempts, consume and fail
  }

  if (entry.otp !== otp) return null;

  // Valid — consume the OTP
  otpStore.delete(key);
  return entry;
}

/**
 * Check if an OTP exists for a given email and purpose (without consuming it).
 */
export function hasOtp(email: string, purpose: 'register' | 'reset'): boolean {
  cleanExpired();
  return otpStore.has(`${email}:${purpose}`);
}
