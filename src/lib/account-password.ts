import crypto from 'crypto';

// Letters and digits only, leaving out look-alikes (0/O, 1/l/I) so the password is easy to read from an email
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';

/**
 * A random password of 8 to 10 letters and digits, always containing at least one of each.
 * Used for accounts that are created automatically at checkout (the customer is emailed the password).
 */
export function generatePassword(): string {
  const length = crypto.randomInt(8, 11); // 8, 9 or 10
  const all = LETTERS + DIGITS;
  const chars = [LETTERS[crypto.randomInt(LETTERS.length)], DIGITS[crypto.randomInt(DIGITS.length)]];
  while (chars.length < length) chars.push(all[crypto.randomInt(all.length)]);
  // Shuffle so the guaranteed letter and digit aren't always first
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
