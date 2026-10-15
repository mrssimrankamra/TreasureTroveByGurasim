import Link from "next/link";
import { CheckCircle2, Sparkles, Clock, AlertCircle } from "lucide-react";
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import prisma from '@/lib/db';
import { sessionOptions, SessionData } from '@/lib/auth';
import { redirect } from "next/navigation";

export default async function OrderSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const resolvedSearchParams = await searchParams;
  const orderNumber = resolvedSearchParams.order as string;

  if (!orderNumber) {
    redirect('/shop');
  }

  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

  if (!session.isLoggedIn) {
    redirect(`/login?redirect=/order-success?order=${orderNumber}`);
  }

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: { payment: true },
  });

  if (!order || order.customerId !== session.userId) {
    redirect('/account/orders');
  }

  const isPendingPayment = order.status === 'PENDING_PAYMENT' || (order.payment && order.payment.status === 'UNPAID' && order.payment.method !== 'cod');
  const isVaultPurchase = order.kind === 'VAULT';
  const isDelivery = order.kind === 'VAULT_DELIVERY';

  return (
    <div className="container mx-auto px-4 py-24 min-h-[70vh] flex items-center justify-center">
      <div className="max-w-xl w-full bg-brand-champagne p-8 md:p-16 text-center shadow-soft relative overflow-hidden">
        {/* Decorative elements */}
        <Sparkles className="absolute top-8 left-8 w-6 h-6 text-brand-gold opacity-50" />
        <Sparkles className="absolute bottom-8 right-8 w-8 h-8 text-brand-gold opacity-50" />
        
        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-8 shadow-sm">
          {isPendingPayment ? (
            <Clock className="w-10 h-10 text-brand-gold" />
          ) : order.status === 'CANCELLED' ? (
             <AlertCircle className="w-10 h-10 text-red-500" />
          ) : (
            <CheckCircle2 className="w-10 h-10 text-brand-charcoal" />
          )}
        </div>
        
        <h1 className="font-serif text-3xl md:text-5xl font-medium mb-4">
          {isPendingPayment 
            ? "Payment Verifying ⏳" 
            : order.status === 'CANCELLED'
            ? "Order Cancelled"
            : isVaultPurchase
            ? "Added to Your Vault ✨"
            : isDelivery
            ? "Delivery Requested ✨"
            : "Order Confirmed ✨"}
        </h1>
        
        <p className="text-gray-600 text-lg mb-8 leading-relaxed">
          {isPendingPayment 
            ? "We are waiting for final confirmation from your bank. Don't worry, we'll email you once it's confirmed!" 
            : order.status === 'CANCELLED'
            ? "This order has been cancelled."
            : isVaultPurchase
            ? "Thank you! Your pieces are safe in your vault. Open My Vault whenever you want them delivered, and you pay shipping only then."
            : isDelivery
            ? "We have your delivery request. We will ship the items from your vault soon and email you the tracking details."
            : "Thank you for shopping with Treasure Trove. Your beautiful new pieces are being prepared for shipment."}
        </p>

        <div className="bg-white p-6 mb-10 text-left border border-gray-200">
          <p className="text-sm text-gray-500 uppercase tracking-wider mb-1">Order Number</p>
          <p className="font-medium text-lg mb-4">#{order.orderNumber}</p>
          
          <p className="text-sm text-gray-500 uppercase tracking-wider mb-1">
            {order.payment?.status === 'CAPTURED' ? 'Total Paid' : order.payment?.method === 'cod' ? 'Amount to pay on delivery' : 'Order Total'}
          </p>
          <p className="font-medium text-lg">₹{order.total.toLocaleString("en-IN")}</p>
        </div>

        <div className="flex flex-col gap-3">
          {(isVaultPurchase || isDelivery) && order.status !== 'CANCELLED' && (
            <Link href="/account/vault" className="btn-primary w-full block text-center">
              Open My Vault
            </Link>
          )}
          <Link href={`/account/orders/${order.id}`} className="btn-secondary w-full block text-center">
            View Order Details
          </Link>
          <Link href="/shop" className="btn-primary w-full block text-center">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
