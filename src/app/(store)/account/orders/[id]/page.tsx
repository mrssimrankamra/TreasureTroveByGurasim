import { TrackingCard } from "@/components/account/TrackingCard";
import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { sessionOptions, SessionData } from "@/lib/auth";
import prisma from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Package, Truck, CheckCircle2, Clock } from "lucide-react";
import { PriceBreakdown } from "@/components/ui/PriceBreakdown";
import { getOrderLines } from "@/lib/order-lines";
import { getShippingState, percentLabel } from "@/lib/pricing";

export default async function OrderDetailsPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

  if (!session.isLoggedIn) {
    redirect("/login?callbackUrl=/account/orders/" + params.id);
  }

  const order = await prisma.order.findUnique({
    where: { 
      id: params.id,
    },
    include: {
      items: true,
      payment: true,
    }
  });

  if (!order || order.customerId !== session.userId) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h1 className="font-serif text-3xl mb-4">Order not found</h1>
        <p className="text-gray-500 mb-8">The order you are looking for does not exist or you do not have permission to view it.</p>
        <Link href="/account/orders" className="btn-primary">Back to Orders</Link>
      </div>
    );
  }

  const getStatusIcon = (status: string) => {
    switch(status.toUpperCase()) {
      case 'DELIVERED': return <CheckCircle2 className="w-5 h-5 text-green-600" />;
      case 'SHIPPED': return <Truck className="w-5 h-5 text-blue-600" />;
      case 'PROCESSING': return <Package className="w-5 h-5 text-blue-600" />;
      default: return <Clock className="w-5 h-5 text-yellow-600" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status.toUpperCase()) {
      case "DELIVERED":
        return <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-green-50 text-green-700 border border-green-200">{getStatusIcon(status)} Delivered</span>;
      case "PROCESSING":
      case "SHIPPED":
        return <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-blue-50 text-blue-700 border border-blue-200">{getStatusIcon(status)} {status}</span>;
      case "PENDING":
      case "CONFIRMED":
        return <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md bg-yellow-50 text-yellow-800 border border-yellow-200">{getStatusIcon(status)} {status}</span>;
      case "CANCELLED":
      case "REFUNDED":
        return <span className="inline-flex px-3 py-1.5 text-sm font-medium rounded-md bg-gray-50 text-gray-600 border border-gray-200">{status}</span>;
      default:
        return <span className="inline-flex px-3 py-1.5 text-sm font-medium rounded-md bg-gray-50 text-gray-600 border border-gray-200">{status}</span>;
    }
  };

  // Stored as a JSON string by the checkout; older rows may hold an object
  let shippingAddress: any = null;
  try {
    shippingAddress = typeof order.shippingAddress === "string" ? JSON.parse(order.shippingAddress) : order.shippingAddress;
  } catch {
    shippingAddress = null;
  }
  const trackingUrl = order.trackingUrl && /^https?:\/\//i.test(order.trackingUrl) ? order.trackingUrl : null;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 md:py-12">
      <Link href="/account/orders" className="inline-flex items-center text-sm text-gray-500 hover:text-brand-charcoal mb-8 transition-colors">
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to all orders
      </Link>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif text-3xl text-brand-charcoal mb-2">Order #{order.orderNumber}</h1>
          {order.kind === "VAULT" && <p className="text-sm font-medium text-[#7A5833] mb-1">Vault purchase: these items are in your vault</p>}
          {order.kind === "VAULT_DELIVERY" && <p className="text-sm font-medium text-[#7A5833] mb-1">Delivery from your vault</p>}
          <p className="text-gray-500">Placed on {new Date(order.date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        <div className="flex flex-col items-start md:items-end gap-3">
          {getStatusBadge(order.status)}
          {!order.trackingNumber && trackingUrl && (
            <a
              href={trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-charcoal underline underline-offset-4 hover:text-brand-gold transition-colors"
            >
              <Truck className="w-4 h-4" /> Track your order
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {order.trackingNumber && <TrackingCard trackingNumber={order.trackingNumber} />}

          {/* Items */}
          <div className="bg-white border border-gray-200 p-6">
            <h2 className="text-lg font-medium text-brand-charcoal mb-6 border-b border-gray-100 pb-4">Items in your order</h2>
            <div className="space-y-6">
              {getOrderLines(order).map((item) => (
                <div key={item.key} className="flex gap-4">
                  <div className="relative w-20 h-24 bg-gray-50 border border-gray-200 flex-shrink-0">
                    <Image src={item.image || "/placeholder.png"} alt={item.name} fill className="object-cover" />
                  </div>
                  <div className="flex-1 flex flex-col justify-between py-1">
                    <div>
                      <h3 className="text-brand-charcoal font-medium line-clamp-2">{item.name}</h3>
                      {item.variantName && <p className="text-xs text-gray-500">{item.variantName}</p>}
                      <p className="text-sm text-gray-500 mt-1">Qty: {item.quantity}</p>
                    </div>
                    {order.kind === "VAULT_DELIVERY" ? (
                      <p className="text-sm text-gray-500">From your vault (paid earlier)</p>
                    ) : item.isGift ? (
                      <p className="font-medium text-green-700">
                        FREE <span className="ml-1 text-[10px] font-semibold uppercase tracking-wider bg-green-100 text-green-700 px-1.5 py-0.5 rounded">Free gift</span>
                      </p>
                    ) : (
                      <p className="font-medium">
                        {item.mrp && item.mrp > item.price && <span className="text-sm text-gray-400 line-through mr-2">₹{item.mrp.toLocaleString("en-IN")}</span>}
                        ₹{item.price.toLocaleString("en-IN")}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Payment Info */}
          <div className="bg-white border border-gray-200 p-6">
            <h2 className="text-lg font-medium text-brand-charcoal mb-6 border-b border-gray-100 pb-4">Payment Information</h2>
            <div className="grid grid-cols-2 gap-y-4 text-sm">
              <div className="text-gray-500">Payment Method</div>
              <div className="font-medium text-right uppercase">{order.payment?.method === 'cod' ? 'Cash on Delivery' : order.payment?.method === 'free' ? 'No delivery charge' : order.payment?.method === 'manual' ? 'Arranged with the store' : order.payment?.method || 'Online'}</div>
              
              <div className="text-gray-500">Payment Status</div>
              <div className="font-medium text-right">{order.payment?.status || 'PENDING'}</div>
              
              {order.payment?.transactionId && (
                <>
                  <div className="text-gray-500">Transaction ID</div>
                  <div className="font-medium text-right truncate pl-4" title={order.payment.transactionId}>{order.payment.transactionId}</div>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Order Summary */}
          <div className="bg-white border border-gray-200 p-6">
            <h2 className="text-lg font-medium text-brand-charcoal mb-6 border-b border-gray-100 pb-4">Order Summary</h2>
            {order.kind === "VAULT_DELIVERY" ? (
              <div className="text-sm">
                <div className="flex justify-between py-2 text-gray-700">
                  <span>Delivery charge{getShippingState(order) ? ` to ${getShippingState(order)}` : ""}</span>
                  <span className="font-medium">{order.shipping === 0 ? "FREE" : `₹${order.shipping.toLocaleString("en-IN")}`}</span>
                </div>
                <div className="flex justify-between items-end border-t border-gray-300 pt-4 mt-2">
                  <span className="font-semibold text-gray-900">Total</span>
                  <span className="font-serif text-2xl font-semibold text-gray-900">₹{order.total.toLocaleString("en-IN")}</span>
                </div>
                <p className="text-xs text-gray-500 mt-3">The items were paid for when you added them to your vault.</p>
              </div>
            ) : (
            <PriceBreakdown
              tone="store"
              data={{
                mrpTotal: order.mrpTotal,
                subtotal: order.subtotal,
                firstOrderDiscount: order.firstOrderDiscount,
                couponDiscount: order.couponDiscount,
                couponCode: order.couponCode,
                couponLabel: order.couponLabel,
                shippingState: getShippingState(order),
                discount: order.discount,
                shipping: order.shipping,
                shippingValueText: order.kind === "VAULT" ? "At delivery" : null,
                total: order.total,
              }}
            />
            )}
          </div>

          {/* Shipping Details */}
          {order.kind === "VAULT" ? (
            <div className="bg-gray-50 border border-gray-200 p-6">
              <h2 className="text-lg font-medium text-brand-charcoal mb-2">Nothing to ship yet</h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                These items are in your vault. When you want them delivered, open My Vault, choose the items and pay the delivery charge for your state.
              </p>
              <Link href="/account/vault" className="btn-primary inline-block mt-4 text-center">Open My Vault</Link>
            </div>
          ) : (
          <div className="bg-gray-50 border border-gray-200 p-6">
            <h2 className="text-lg font-medium text-brand-charcoal mb-4">Shipping Address</h2>
            <div className="text-sm text-gray-600 leading-relaxed">
              <p className="font-medium text-brand-charcoal text-base mb-1">{order.customerName}</p>
              {shippingAddress && (
                <>
                  <p>{shippingAddress.address}</p>
                  <p>{shippingAddress.city}, {shippingAddress.state} {shippingAddress.pincode}</p>
                  <p className="mt-2 pt-2 border-t border-gray-200">
                    <span className="text-gray-500 block text-xs uppercase tracking-wider mb-0.5">Contact</span>
                    {shippingAddress.phone}<br/>
                    {order.customerEmail}
                  </p>
                </>
              )}
            </div>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
