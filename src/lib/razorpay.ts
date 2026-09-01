import Razorpay from 'razorpay';
import crypto from 'crypto';

let razorpayInstance: Razorpay | null = null;

export function getRazorpay(): Razorpay {
  if (!razorpayInstance) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      throw new Error(
        'Razorpay credentials not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env'
      );
    }

    razorpayInstance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
  }

  return razorpayInstance;
}

/**
 * Verify Razorpay payment signature using constant-time comparison.
 * See: https://razorpay.com/docs/webhooks/validate-test/
 */
export function verifyPaymentSignature({
  orderId,
  paymentId,
  signature,
}: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) return false;

  const body = orderId + '|' + paymentId;
  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(body)
    .digest('hex');

  // Constant-time comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature, 'hex'),
      Buffer.from(signature, 'hex')
    );
  } catch {
    return false;
  }
}

/**
 * Verify Razorpay webhook signature using constant-time comparison.
 */
export function verifyWebhookSignature(
  body: string,
  signature: string
): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) return false;

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(body)
    .digest('hex');

  // Constant-time comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature, 'hex'),
      Buffer.from(signature, 'hex')
    );
  } catch {
    return false;
  }
}

/**
 * Verify payment status and amount via Razorpay Payments API.
 * This is the authoritative source of truth — never trust frontend alone.
 */
export async function verifyPaymentViaAPI(paymentId: string): Promise<{
  verified: boolean;
  status?: string;
  amount?: number;
  currency?: string;
  method?: string;
  orderId?: string;
  error?: string;
}> {
  try {
    const razorpay = getRazorpay();
    const payment = await razorpay.payments.fetch(paymentId);

    return {
      verified: true,
      status: payment.status,
      amount: payment.amount as number,
      currency: payment.currency,
      method: payment.method,
      orderId: payment.order_id,
    };
  } catch (error: any) {
    console.error('Razorpay payment verification API error:', error?.message);
    return {
      verified: false,
      error: error?.message || 'Failed to verify payment via Razorpay API',
    };
  }
}
