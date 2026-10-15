import prisma from '@/lib/db';
import { ORDER_KIND } from '@/lib/vault-items';

/**
 * Emails sent once an order is paid (or confirmed without online payment): the customer's confirmation, and,
 * for a vault delivery, a notice to the store owner that the customer wants their vault shipped.
 * Used by the payment verification, the Razorpay webhook and the vault delivery request.
 */
export async function sendOrderConfirmedEmails(orderId: string, options: { notifyAdmin?: boolean } = {}): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, payment: true },
  });
  if (!order) return;

  const { sendOrderConfirmationEmail, sendVaultDeliveryAdminEmail } = await import('@/lib/email');

  if (order.customerEmail) {
    await sendOrderConfirmationEmail(order.customerEmail, {
      kind: order.kind,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      mrpTotal: order.mrpTotal,
      firstOrderDiscount: order.firstOrderDiscount,
      couponDiscount: order.couponDiscount,
      couponCode: order.couponCode,
      couponLabel: order.couponLabel,
      gifts: Array.isArray(order.gifts) ? (order.gifts as any[]).map((g) => ({ name: g.name, quantity: g.quantity })) : [],
      items: order.items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        variantName: item.variantName,
        isGift: item.isGift,
        mrp: item.mrp,
      })),
      subtotal: order.subtotal,
      discount: order.discount,
      shipping: order.shipping,
      total: order.total,
      shippingAddress: order.shippingAddress,
      paymentMethod: order.payment?.method === 'cod' ? 'cod' : order.payment?.method === 'manual' || order.payment?.method === 'free' ? order.payment.method : 'online',
    }).catch((err) => console.error('Failed to send confirmation email', err));
  }

  if (order.kind === ORDER_KIND.DELIVERY && options.notifyAdmin !== false) {
    const customGifts = Array.isArray(order.gifts) ? (order.gifts as any[]) : [];
    await sendVaultDeliveryAdminEmail({
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      total: order.total,
      shippingAddress: order.shippingAddress,
      lines: [
        ...order.items.map((i) => ({ name: i.name, quantity: i.quantity, variantName: i.variantName })),
        ...customGifts.map((g) => ({ name: g.name, quantity: Number(g.quantity) || 1 })),
      ],
    }).catch((err) => console.error('Failed to send vault delivery notice', err));
  }
}
