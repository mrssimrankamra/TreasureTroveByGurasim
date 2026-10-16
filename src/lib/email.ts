import { percentLabel, getShippingState } from '@/lib/pricing';
import nodemailer from 'nodemailer';
import { getSiteUrl } from '@/lib/site-url';
import { BRAND } from '@/config/brand';
import { normalizeTrackingNumber } from '@/lib/tracking';

// Mail server. Preferred: the store's own domain mailbox over SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER,
// SMTP_PASS, EMAIL_FROM), so mail is signed by the same domain as the website (SPF/DKIM match) and lands in
// the inbox. If SMTP_HOST is not set it falls back to the Gmail account (GMAIL_USER / GMAIL_APP_PASSWORD).
const USE_SMTP = !!process.env.SMTP_HOST;
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);

const transporter = USE_SMTP
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });

const MAIL_CONFIGURED = USE_SMTP
  ? !!(process.env.SMTP_USER && process.env.SMTP_PASS)
  : !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

const FROM_NAME = 'Treasure Trove by Gurasim';
const FROM_EMAIL = process.env.EMAIL_FROM || process.env.SMTP_USER || process.env.GMAIL_USER || 'noreply@treasuretrove.com';
// Customers who reply, and the contact-form messages, go to the brand's own inbox
const REPLY_TO = process.env.EMAIL_REPLY_TO || 'official.simrankamra@gmail.com';

/** A plain-text copy of an HTML email. Mail with both parts is much less likely to be marked as spam. */
function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/tr|\/li)\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Public site address, used for absolute links and the logo image in emails
const SITE_URL = getSiteUrl();

// ─── Base send function ─────────────────────────────────────────────────

// Returns true if the email was handed to Gmail successfully.
// Callers on serverless (Vercel) must await this (or wrap it in `after()`),
// otherwise the function can be frozen before the email is sent.
async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  if (!MAIL_CONFIGURED) {
    console.error(`[EMAIL] Mail server not configured (SMTP_* or GMAIL_*) — cannot send "${subject}"`);
    return false;
  }
  try {
    await transporter.sendMail({
      from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
      replyTo: REPLY_TO,
      to,
      subject,
      html,
      text: htmlToText(html),
    });
    console.log(`[EMAIL] Sent "${subject}" to ${to}`);
    return true;
  } catch (error) {
    console.error(`[EMAIL] Failed to send "${subject}" to ${to}:`, error);
    // Don't throw — email failure shouldn't break the main flow
    return false;
  }
}

// Escape user-supplied text before putting it into email HTML
function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Strip CR/LF so user input can't inject extra mail headers via the subject
function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ');
}

// ─── Shared styles ──────────────────────────────────────────────────────

const emailWrapper = (content: string, opts: { logo?: boolean } = {}) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0; padding:0; background-color:#EDE0D4; font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#EDE0D4; padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; background-color:#ffffff; border-radius:8px; overflow:hidden; box-shadow:0 2px 8px rgba(0,0,0,0.06);">
          <!-- Header -->
          <tr>
            <td style="background-color:#7A5833; padding:24px 32px; text-align:center;">
              ${opts.logo === false ? '' : `<img src="${SITE_URL}/logo-tile.png" width="72" height="72" alt="Treasure Trove by Gurasim" style="display:block; margin:0 auto 12px; width:72px; height:72px; border-radius:8px; border:0;" />`}
              <h1 style="margin:0; color:#ffffff; font-size:24px; font-weight:400; letter-spacing:3px; font-family:Georgia,'Times New Roman',serif;">TREASURE TROVE BY GURASIM</h1>
            </td>
          </tr>
          <!-- Content -->
          <tr>
            <td style="padding:32px;">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color:#fafafa; padding:20px 32px; text-align:center; border-top:1px solid #eee;">
              <p style="margin:0; font-size:12px; color:#999;">© ${new Date().getFullYear()} Treasure Trove by Gurasim. All rights reserved.</p>
              <p style="margin:4px 0 0; font-size:12px; color:#bbb;">Premium Jewelry Collection</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

// OTP and account mails carry no remote image or site link: a message from a free mail address that pulls a
// picture from a brand-new domain is what spam filters distrust most.
// ─── OTP Email ──────────────────────────────────────────────────────────

export async function sendOtpEmail(to: string, name: string, otp: string): Promise<boolean> {
  const html = emailWrapper(`
    <h2 style="margin:0 0 8px; color:#7A5833; font-size:20px; font-family:Georgia,serif;">Hello ${esc(name)},</h2>
    <p style="margin:0 0 24px; color:#666; font-size:14px; line-height:1.6;">
      Use the verification code below to complete your request. This code expires in <strong>10 minutes</strong>.
    </p>
    <div style="text-align:center; margin:24px 0;">
      <div style="display:inline-block; background-color:#EDE0D4; border:2px dashed #d4af37; border-radius:8px; padding:16px 40px;">
        <span style="font-size:36px; font-weight:700; letter-spacing:12px; color:#7A5833; font-family:'Courier New',monospace;">${otp}</span>
      </div>
    </div>
    <p style="margin:24px 0 0; color:#999; font-size:13px; line-height:1.5;">
      If you didn't request this code, you can safely ignore this email. Someone may have entered your email address by mistake.
    </p>
  `, { logo: false });

  return sendEmail(to, `Your Treasure Trove verification code: ${otp}`, html);
}

// ─── Account Created At Checkout Email ──────────────────────────────────

export async function sendAccountCreatedEmail(to: string, name: string, password: string): Promise<boolean> {
  const html = emailWrapper(`
    <h2 style="margin:0 0 8px; color:#7A5833; font-size:20px; font-family:Georgia,serif;">Welcome, ${esc(name)}!</h2>
    <p style="margin:0 0 20px; color:#666; font-size:14px; line-height:1.6;">
      We created a Treasure Trove by Gurasim account for you while you were checking out, so you can track your orders,
      see your invoices and check out faster next time.
    </p>
    <p style="margin:0 0 8px; color:#666; font-size:14px;">Here are your sign-in details:</p>
    <div style="background-color:#EDE0D4; border-radius:8px; padding:16px 20px; margin:0 0 20px;">
      <p style="margin:0 0 6px; font-size:14px; color:#333;"><span style="color:#999;">Email:</span> <strong>${esc(to)}</strong></p>
      <p style="margin:0; font-size:14px; color:#333;"><span style="color:#999;">Password:</span>
        <strong style="font-family:'Courier New',monospace; font-size:16px; letter-spacing:1px; color:#7A5833;">${esc(password)}</strong></p>
    </div>
    <div style="text-align:center; margin:24px 0;">
      <a href="${SITE_URL}/login" style="display:inline-block; background-color:#7A5833; color:#ffffff; padding:12px 32px; text-decoration:none; border-radius:4px; font-size:14px; font-weight:600; letter-spacing:1px;">SIGN IN</a>
    </div>
    <p style="margin:0; color:#999; font-size:13px; line-height:1.5;">
      Want a password of your own? Use <strong>Forgot password</strong> on the sign-in page. If you didn&apos;t place an order with us,
      you can ignore this email.
    </p>
  `, { logo: false });

  return sendEmail(to, 'Your Treasure Trove by Gurasim account is ready', html);
}

// ─── Order Confirmation Email ───────────────────────────────────────────

interface OrderEmailData {
  orderNumber: string;
  customerName: string;
  items: Array<{ name: string; quantity: number; price: number; mrp?: number | null; variantName?: string | null; isGift?: boolean }>;
  /** free gifts that are not catalogue products */
  gifts?: Array<{ name: string; quantity: number }>;
  /** price breakdown (missing on orders placed before it was recorded) */
  mrpTotal?: number | null;
  firstOrderDiscount?: number | null;
  couponDiscount?: number | null;
  couponCode?: string | null;
  couponLabel?: string | null;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  shippingAddress?: any;
  paymentMethod?: string;
  /** "VAULT": items went into the customer's vault. "VAULT_DELIVERY": items from the vault are being shipped. */
  kind?: string;
}

export async function sendOrderConfirmationEmail(to: string, order: OrderEmailData): Promise<boolean> {
  const isDelivery = order.kind === 'VAULT_DELIVERY';
  const isVaultPurchase = order.kind === 'VAULT';
  const giftBadge = ' <span style="background:#dcfce7; color:#166534; font-size:11px; padding:1px 6px; border-radius:3px;">FREE GIFT</span>';
  const allLines = [
    ...order.items.filter((i) => !i.isGift),
    ...order.items.filter((i) => i.isGift),
    ...(order.gifts ?? []).map((g) => ({ name: g.name, quantity: g.quantity, price: 0, variantName: null, isGift: true })),
  ];
  const itemRows = allLines.map(item => `
    <tr>
      <td style="padding:10px 0; border-bottom:1px solid #f0f0f0; font-size:14px; color:#333;">
        ${esc(item.name)}${item.variantName ? ` <span style="color:#999;">(${esc(item.variantName)})</span>` : ''}${item.isGift ? giftBadge : ''}
        ${!isDelivery && !item.isGift && (item as any).mrp && (item as any).mrp > item.price
          ? `<div style="font-size:12px; color:#999; margin-top:2px;"><span style="text-decoration:line-through;">₹${(item as any).mrp.toLocaleString('en-IN')}</span> &nbsp;₹${item.price.toLocaleString('en-IN')} each · <span style="color:#16a34a;">${percentLabel((item as any).mrp - item.price, (item as any).mrp)} off</span></div>`
          : ''}
      </td>
      <td style="padding:10px 0; border-bottom:1px solid #f0f0f0; font-size:14px; color:#666; text-align:center;">
        ${item.quantity}
      </td>
      <td style="padding:10px 0; border-bottom:1px solid #f0f0f0; font-size:14px; color:${item.isGift ? '#16a34a' : '#333'}; text-align:right;">
        ${isDelivery ? 'From your vault' : item.isGift ? 'FREE' : `₹${(item.price * item.quantity).toLocaleString('en-IN')}`}
      </td>
    </tr>
  `).join('');

  // Price breakdown: MRP → discount on MRP → first-order discount → coupon → shipping → total
  const productDiscount = order.mrpTotal && order.mrpTotal > order.subtotal ? order.mrpTotal - order.subtotal : 0;
  const firstOrder = order.firstOrderDiscount || 0;
  const coupon = order.couponDiscount || 0;
  const legacyDiscount = order.firstOrderDiscount == null && order.couponDiscount == null ? order.discount || 0 : 0;
  const totalSaved = productDiscount + firstOrder + coupon + legacyDiscount;
  const row = (label: string, value: string, color = '#666', valueColor = '#333') => `
      <tr>
        <td style="padding:4px 0; font-size:14px; color:${color};">${label}</td>
        <td style="padding:4px 0; font-size:14px; color:${valueColor}; text-align:right;">${value}</td>
      </tr>`;
  const mrpPercent = order.mrpTotal ? percentLabel(productDiscount, order.mrpTotal) : '';
  const firstPercent = firstOrder > 0 ? percentLabel(firstOrder, order.subtotal) : '';
  const shipState = getShippingState(order);
  const breakdownRows = isDelivery
    ? row(`Delivery charge${shipState ? ` to ${esc(shipState)}` : ''}`, order.shipping === 0 ? 'FREE' : `₹${order.shipping.toLocaleString('en-IN')}`)
    : [
    order.mrpTotal
      ? row('Total MRP', `₹${order.mrpTotal.toLocaleString('en-IN')}`) +
        (productDiscount > 0 ? row(`Discount on MRP${mrpPercent ? ` (${mrpPercent} off)` : ''}`, `-₹${productDiscount.toLocaleString('en-IN')}`, '#16a34a', '#16a34a') : '') +
        (productDiscount > 0 && (firstOrder > 0 || coupon > 0) ? row('Subtotal', `₹${order.subtotal.toLocaleString('en-IN')}`) : '')
      : row('Subtotal', `₹${order.subtotal.toLocaleString('en-IN')}`),
    firstOrder > 0 ? row(`First order discount${firstPercent ? ` (${firstPercent})` : ''}`, `-₹${firstOrder.toLocaleString('en-IN')}`, '#16a34a', '#16a34a') : '',
    coupon > 0 ? row(`Coupon${order.couponCode ? ` ${esc(order.couponCode)}` : ''}${order.couponLabel ? ` (${esc(order.couponLabel)})` : ''}`, `-₹${coupon.toLocaleString('en-IN')}`, '#16a34a', '#16a34a') : '',
    legacyDiscount > 0 ? row('Discount', `-₹${legacyDiscount.toLocaleString('en-IN')}`, '#16a34a', '#16a34a') : '',
    isVaultPurchase
      ? row('Shipping', 'Paid when you deliver')
      : row(`Shipping${shipState ? ` to ${esc(shipState)}` : ''}`, order.shipping === 0 ? 'FREE' : `₹${order.shipping.toLocaleString('en-IN')}`),
  ].join('');

  const address = order.shippingAddress
    ? (typeof order.shippingAddress === 'string' ? JSON.parse(order.shippingAddress) : order.shippingAddress)
    : null;

  const html = emailWrapper(`
    <h2 style="margin:0 0 8px; color:#7A5833; font-size:20px; font-family:Georgia,serif;">${isDelivery ? 'Delivery Requested' : isVaultPurchase ? 'Added to Your Vault' : 'Order Confirmed!'}</h2>
    <p style="margin:0 0 4px; color:#666; font-size:14px;">
      ${isDelivery
        ? `Hi ${esc(order.customerName)}, we have received your request to deliver the items from your vault.`
        : isVaultPurchase
        ? `Hi ${esc(order.customerName)}, thank you! Your items are safely in your vault. Open My Vault whenever you want them delivered. Shipping is paid only then, so you can keep adding and pay it once.`
        : `Hi ${esc(order.customerName)}, thank you for your order.`}
    </p>
    <p style="margin:0 0 24px; color:#999; font-size:13px;">
      Order <strong style="color:#7A5833;">#${esc(order.orderNumber)}</strong>
    </p>

    <!-- Items -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">
      <thead>
        <tr style="border-bottom:2px solid #7A5833;">
          <th style="padding:8px 0; text-align:left; font-size:12px; color:#999; text-transform:uppercase; letter-spacing:1px;">Item</th>
          <th style="padding:8px 0; text-align:center; font-size:12px; color:#999; text-transform:uppercase; letter-spacing:1px;">Qty</th>
          <th style="padding:8px 0; text-align:right; font-size:12px; color:#999; text-transform:uppercase; letter-spacing:1px;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
      </tbody>
    </table>

    <!-- Totals -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
      ${breakdownRows}
      <tr>
        <td style="padding:12px 0 0; font-size:18px; font-weight:700; color:#7A5833; border-top:2px solid #7A5833;">Total</td>
        <td style="padding:12px 0 0; font-size:18px; font-weight:700; color:#7A5833; text-align:right; border-top:2px solid #7A5833;">₹${order.total.toLocaleString('en-IN')}</td>
      </tr>
    </table>
    ${totalSaved > 0 ? `<p style="margin:0 0 24px; text-align:right; font-size:12px; color:#16a34a;">You saved ₹${totalSaved.toLocaleString('en-IN')}${order.mrpTotal ? ` (${percentLabel(totalSaved, order.mrpTotal)} of MRP)` : ''} on this order</p>` : '<div style="margin-bottom:24px;"></div>'}

    <!-- Payment -->
    <p style="margin:0 0 16px; font-size:13px; color:#999;">
      Payment: <strong style="color:#333;">${isDelivery && order.paymentMethod === 'manual' ? 'Arranged with us directly' : isDelivery && order.paymentMethod === 'free' ? 'No delivery charge' : order.paymentMethod === 'cod' ? `CASH ON DELIVERY — please pay ₹${esc(order.total.toLocaleString('en-IN'))} when your order arrives` : esc((order.paymentMethod || 'Online').toUpperCase())}</strong>
    </p>

    ${address ? `
    <!-- Shipping Address -->
    <div style="background-color:#fafafa; border-radius:6px; padding:16px; margin-bottom:16px;">
      <p style="margin:0 0 8px; font-size:12px; color:#999; text-transform:uppercase; letter-spacing:1px;">Delivering To</p>
      <p style="margin:0; font-size:14px; color:#333; line-height:1.6;">
        <strong>${esc(address.name || order.customerName)}</strong><br/>
        ${esc(address.address)}<br/>
        ${esc(address.city)}${address.state ? `, ${esc(address.state)}` : ''} ${esc(address.pincode)}<br/>
        ${address.phone ? `Phone: ${esc(address.phone)}` : ''}
      </p>
    </div>` : ''}

    <p style="margin:16px 0 0; color:#999; font-size:13px; line-height:1.5;">
      ${isVaultPurchase ? 'Nothing is shipped until you ask for delivery from My Vault.' : "We'll notify you when your order ships."} If you have any questions, reply to this email.
    </p>
  `);

  const subject = isDelivery
    ? `Delivery requested — #${order.orderNumber} | Treasure Trove by Gurasim`
    : isVaultPurchase
    ? `Added to your vault — #${order.orderNumber} | Treasure Trove by Gurasim`
    : `Order Confirmed — #${order.orderNumber} | Treasure Trove by Gurasim`;
  return sendEmail(to, subject, html);
}

// ─── Vault delivery requested (to the store owner) ──────────────────────

export async function sendVaultDeliveryAdminEmail(order: {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  total: number;
  shippingAddress?: any;
  lines: Array<{ name: string; quantity: number; variantName?: string | null }>;
}): Promise<boolean> {
  const address = order.shippingAddress
    ? (typeof order.shippingAddress === 'string' ? JSON.parse(order.shippingAddress) : order.shippingAddress)
    : null;
  const lines = order.lines.map((l) => `<li>${esc(l.name)}${l.variantName ? ` (${esc(l.variantName)})` : ''} × ${l.quantity}</li>`).join('');
  const html = emailWrapper(`
    <h2 style="margin:0 0 8px; color:#7A5833; font-size:20px; font-family:Georgia,serif;">A customer wants their vault delivered</h2>
    <p style="margin:0 0 16px; color:#666; font-size:14px;">
      <strong>${esc(order.customerName)}</strong> (${esc(order.customerEmail)}) asked for these items to be shipped. Delivery order <strong style="color:#7A5833;">#${esc(order.orderNumber)}</strong>, delivery charge ₹${order.total.toLocaleString('en-IN')}.
    </p>
    <ul style="margin:0 0 16px; padding-left:20px; color:#333; font-size:14px; line-height:1.7;">${lines}</ul>
    ${address ? `<div style="background-color:#fafafa; border-radius:6px; padding:16px; margin-bottom:16px; font-size:14px; color:#333; line-height:1.6;">
      <strong>${esc(address.name)}</strong><br/>${esc(address.address)}<br/>${esc(address.city)}${address.state ? `, ${esc(address.state)}` : ''} ${esc(address.pincode)}<br/>${address.phone ? `Phone: ${esc(address.phone)}` : ''}
    </div>` : ''}
    <p style="margin:0; text-align:center;">
      <a href="${SITE_URL}/admin/vault" style="display:inline-block; background-color:#7A5833; color:#ffffff; padding:12px 32px; text-decoration:none; border-radius:4px; font-size:14px; font-weight:600; letter-spacing:1px;">OPEN VAULT IN ADMIN</a>
    </p>
  `);
  return sendEmail(REPLY_TO, oneLine(`Vault delivery requested — #${order.orderNumber} (${order.customerName})`), html);
}

// ─── Order Shipped Email ────────────────────────────────────────────────

export async function sendOrderShippedEmail(
  to: string,
  order: { orderNumber: string; customerName: string; trackingNumber?: string | null; trackingUrl?: string | null }
): Promise<boolean> {
  const courier = BRAND.courier.name;
  const trackPage = BRAND.courier.trackingPageUrl;
  const trackingNumber = order.trackingNumber ? normalizeTrackingNumber(order.trackingNumber) : '';

  // Older orders have a tracking link instead of a number. Only allow http(s) links in the email
  let trackingUrl: string | null = null;
  if (!trackingNumber && order.trackingUrl) {
    try {
      const parsed = new URL(order.trackingUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') trackingUrl = parsed.toString();
    } catch { /* ignore invalid URL */ }
  }

  const trackingBlock = trackingNumber
    ? `
    <div style="background-color:#faf6f1; border:1px solid #e5d5c0; border-radius:6px; padding:20px; margin:24px 0; text-align:center;">
      <p style="margin:0 0 6px; font-size:12px; color:#999; text-transform:uppercase; letter-spacing:1px;">Your tracking number</p>
      <p style="margin:0; font-size:26px; font-weight:700; letter-spacing:3px; color:#7A5833; font-family:'Courier New',monospace; word-break:break-all;">${esc(trackingNumber)}</p>
      <p style="margin:6px 0 0; font-size:12px; color:#999;">Shipped with ${esc(courier)}</p>
    </div>

    <div style="background-color:#fafafa; border-radius:6px; padding:16px 20px; margin:0 0 24px;">
      <p style="margin:0 0 8px; font-size:14px; font-weight:600; color:#333;">How to track your order</p>
      <ol style="margin:0; padding-left:20px; color:#555; font-size:14px; line-height:1.8;">
        <li>Copy your tracking number above.</li>
        <li>Open the ${esc(courier)} tracking page: <a href="${esc(trackPage)}" style="color:#7A5833;">${esc(trackPage)}</a></li>
        <li>Paste the number into the tracking box and press Track.</li>
        <li>You will see where your parcel is and its latest status.</li>
      </ol>
      <p style="margin:10px 0 0; font-size:12px; color:#999; line-height:1.5;">If it does not show up yet, please check again after a few hours. Courier updates can take a little while to appear.</p>
    </div>

    <div style="text-align:center; margin:24px 0;">
      <a href="${esc(trackPage)}"
         style="display:inline-block; background-color:#7A5833; color:#ffffff; padding:12px 32px; text-decoration:none; border-radius:4px; font-size:14px; font-weight:600; letter-spacing:1px;">
        TRACK ON ${esc(courier.toUpperCase())}
      </a>
    </div>`
    : trackingUrl
    ? `
    <div style="text-align:center; margin:24px 0;">
      <a href="${esc(trackingUrl)}"
         style="display:inline-block; background-color:#7A5833; color:#ffffff; padding:12px 32px; text-decoration:none; border-radius:4px; font-size:14px; font-weight:600; letter-spacing:1px;">
        TRACK YOUR ORDER
      </a>
      <p style="margin:12px 0 0; font-size:12px; color:#999; word-break:break-all;">
        Or copy this link: <a href="${esc(trackingUrl)}" style="color:#7A5833;">${esc(trackingUrl)}</a>
      </p>
    </div>`
    : '';

  const html = emailWrapper(`
    <h2 style="margin:0 0 8px; color:#7A5833; font-size:20px; font-family:Georgia,serif;">Your Order Has Shipped! 🚚</h2>
    <p style="margin:0 0 24px; color:#666; font-size:14px; line-height:1.6;">
      Hi ${esc(order.customerName)}, great news! Your order <strong style="color:#7A5833;">#${esc(order.orderNumber)}</strong> has been shipped and is on its way to you.
    </p>

    <div style="background-color:#f0f9ff; border-left:4px solid #3b82f6; border-radius:4px; padding:16px; margin:24px 0;">
      <p style="margin:0; font-size:14px; color:#1e40af;">
        📦 Your package is in transit. You'll receive it within a few business days.
      </p>
    </div>
    ${trackingBlock}

    <p style="margin:24px 0 0; color:#999; font-size:13px; line-height:1.5;">
      We'll send you another email once your order is delivered. If you have any questions, reply to this email.
    </p>
  `);

  return sendEmail(to, `Order Shipped — #${order.orderNumber} | Treasure Trove by Gurasim`, html);
}

// ─── Order Delivered Email ──────────────────────────────────────────────

export async function sendOrderDeliveredEmail(to: string, order: { orderNumber: string; customerName: string }): Promise<boolean> {
  const html = emailWrapper(`
    <h2 style="margin:0 0 8px; color:#7A5833; font-size:20px; font-family:Georgia,serif;">Order Delivered! ✨</h2>
    <p style="margin:0 0 24px; color:#666; font-size:14px; line-height:1.6;">
      Hi ${esc(order.customerName)}, your order <strong style="color:#7A5833;">#${esc(order.orderNumber)}</strong> has been delivered successfully.
    </p>

    <div style="background-color:#f0fdf4; border-left:4px solid #22c55e; border-radius:4px; padding:16px; margin:24px 0;">
      <p style="margin:0; font-size:14px; color:#166534;">
        ✅ Your order has been delivered. We hope you love your new jewelry!
      </p>
    </div>

    <p style="margin:24px 0 16px; color:#666; font-size:14px; line-height:1.6;">
      We'd love to hear your thoughts! Please consider leaving a review for the products you purchased.
    </p>

    <div style="text-align:center; margin:24px 0;">
      <a href="${SITE_URL}/account/orders"
         style="display:inline-block; background-color:#7A5833; color:#ffffff; padding:12px 32px; text-decoration:none; border-radius:4px; font-size:14px; font-weight:600; letter-spacing:1px;">
        LEAVE A REVIEW
      </a>
    </div>

    <p style="margin:16px 0 0; color:#999; font-size:13px; line-height:1.5;">
      Thank you for shopping with Treasure Trove by Gurasim! If you have any concerns, reply to this email.
    </p>
  `);

  return sendEmail(to, `Order Delivered — #${order.orderNumber} | Treasure Trove by Gurasim`, html);
}
// ─── Sold-out Refund Email ──────────────────────────────────────────────

export async function sendOrderRefundedEmail(
  to: string,
  order: { orderNumber: string; customerName: string; amount: number; itemNames: string[] }
): Promise<boolean> {
  const html = emailWrapper(`
    <h2 style="margin:0 0 8px; color:#7A5833; font-size:20px; font-family:Georgia,serif;">Your payment has been refunded</h2>
    <p style="margin:0 0 24px; color:#666; font-size:14px; line-height:1.6;">
      Hi ${esc(order.customerName)}, we're sorry — <strong>${esc(order.itemNames.join(', '))}</strong> sold out
      to another customer just before your payment for order <strong style="color:#7A5833;">#${esc(order.orderNumber)}</strong>
      was completed, so we couldn't confirm your order.
    </p>

    <div style="background-color:#fffbeb; border-left:4px solid #d4af37; border-radius:4px; padding:16px; margin:24px 0;">
      <p style="margin:0; font-size:14px; color:#7A5833;">
        We have refunded <strong>₹${esc(order.amount)}</strong> to your original payment method.
        It usually reaches your account within 5–7 business days.
      </p>
    </div>

    <p style="margin:16px 0 0; color:#999; font-size:13px; line-height:1.5;">
      Thank you for your understanding. If you have any questions, reply to this email.
    </p>
  `);

  return sendEmail(to, `Payment refunded — #${order.orderNumber} | Treasure Trove by Gurasim`, html);
}

// ─── Contact Form Email ─────────────────────────────────────────────────

export async function sendContactEmail(name: string, email: string, message: string) {
  const html = emailWrapper(`
    <h2 style="margin:0 0 8px; color:#7A5833; font-size:20px; font-family:Georgia,serif;">New Contact Form Message</h2>
    <p style="margin:0 0 24px; color:#666; font-size:14px; line-height:1.6;">
      You have received a new message from the Treasure Trove by Gurasim contact form.
    </p>

    <div style="background-color:#EDE0D4; border-left:4px solid #7A5833; border-radius:4px; padding:16px; margin:24px 0;">
      <p style="margin:0 0 8px; font-size:14px; color:#333;"><strong>Name:</strong> ${esc(name)}</p>
      <p style="margin:0 0 8px; font-size:14px; color:#333;"><strong>Email:</strong> ${esc(email)}</p>
      <p style="margin:16px 0 8px; font-size:14px; color:#7A5833; font-weight:bold;">Message:</p>
      <p style="margin:0; font-size:14px; color:#333; line-height:1.6; white-space:pre-wrap;">${esc(message)}</p>
    </div>
  `);

  // We send this to the brand's own email address, using the customer's email as the Reply-To
  try {
    await transporter.sendMail({
      from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
      to: 'official.simrankamra@gmail.com',
      replyTo: email,
      subject: oneLine(`New Contact Message from ${name}`),
      html,
      text: htmlToText(html),
    });
    console.log(`[EMAIL] Sent contact message from ${name}`);
  } catch (error) {
    console.error(`[EMAIL] Failed to send contact message:`, error);
  }
}
