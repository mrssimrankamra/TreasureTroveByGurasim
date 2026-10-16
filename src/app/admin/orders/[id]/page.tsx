"use client";

import { use, useState, useEffect } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Package, Printer, Loader2 } from "lucide-react";
import { BRAND } from "@/config/brand";
import { normalizeTrackingNumber, isValidTrackingNumber, TRACKING_NUMBER_HELP } from "@/lib/tracking";
import Link from "next/link";
import { StatusBadge } from "@/components/admin/StatusBadge";
import Image from "next/image";
import { PriceBreakdown } from "@/components/ui/PriceBreakdown";
import { getOrderLines } from "@/lib/order-lines";
import { getShippingState, percentLabel } from "@/lib/pricing";

export default function OrderDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadOrderIntoForm = (o: any) => {
    setOrder(o);
    setSelectedStatus(o.status.toUpperCase());
    setTrackingNumber(o.trackingNumber || "");
  };

  useEffect(() => {
    fetch(`/api/admin/orders/${id}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) setError(data.error);
        else loadOrderIntoForm(data.order);
      })
      .catch(() => setError("Failed to fetch order"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-gray-500" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="text-center py-20">
        <h2 className="text-2xl font-semibold mb-2">Order Not Found</h2>
        <p className="text-gray-500 mb-6">{error || "The requested order does not exist."}</p>
        <Link href="/admin/orders" className="btn-primary">Back to Orders</Link>
      </div>
    );
  }

  const handleStatusSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeTrackingNumber(trackingNumber);
    if (cleaned && !isValidTrackingNumber(cleaned)) {
      setStatusMessage({ type: "error", text: `Tracking number: ${TRACKING_NUMBER_HELP}` });
      return;
    }
    setUpdating(true);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: selectedStatus, trackingNumber: normalizeTrackingNumber(trackingNumber), notifyCustomer }),
      });
      const data = await res.json();

      if (data.success) {
        loadOrderIntoForm(data.order);
        let text = "Order updated.";
        if (data.emailSent === true) text = `Order updated and email sent to ${data.order.customerEmail}.`;
        if (data.emailSent === false) text = "Order updated, but the email could not be sent. Check the Gmail settings / Vercel logs.";
        setStatusMessage({ type: data.emailSent === false ? "error" : "success", text });
      } else {
        setStatusMessage({ type: "error", text: data.error || "Failed to update status" });
      }
    } catch (err) {
      setStatusMessage({ type: "error", text: "Failed to update status" });
    } finally {
      setUpdating(false);
    }
  };

  const fulfillmentStatus = order.status.charAt(0).toUpperCase() + order.status.slice(1).toLowerCase();
  // A vault purchase ships nothing (its items sit in the customer's vault); a vault delivery ships items paid for earlier
  const isVaultPurchase = order.kind === 'VAULT';
  const isDelivery = order.kind === 'VAULT_DELIVERY';
  const rawPaymentStatus: string = (order.payment?.status || 'PENDING').toUpperCase();
  const paymentStatus = rawPaymentStatus.charAt(0) + rawPaymentStatus.slice(1).toLowerCase();
  const pMethod = order.payment?.method || 'N/A';
  let shippingAddress: any = null;
  try {
    shippingAddress = typeof order.shippingAddress === 'string' ? JSON.parse(order.shippingAddress) : order.shippingAddress;
  } catch {
    shippingAddress = null;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Header — hidden when printing */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-4">
          <Link href="/admin/orders" className="p-2 border border-gray-200 rounded-md hover:bg-gray-50 transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-500" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-gray-900">{order.orderNumber}</h1>
              {isVaultPurchase && <span className="text-[11px] font-semibold uppercase tracking-wider bg-[#EDE0D4] text-[#7A5833] px-2 py-1 rounded">Vault purchase</span>}
              {isDelivery && <span className="text-[11px] font-semibold uppercase tracking-wider bg-blue-50 text-blue-700 px-2 py-1 rounded">Vault delivery</span>}
              <StatusBadge status={fulfillmentStatus as any} />
              <StatusBadge status={paymentStatus as any} />
            </div>
            <p className="text-gray-500 mt-1">
              Placed on {new Date(order.date).toLocaleString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <a href={`/admin/orders/${order.id}/invoice`} className="btn-secondary flex items-center gap-2 py-2 px-4">
            <Printer className="w-4 h-4" /> Print Invoice
          </a>
        </div>
      </div>

      {/* Print-only Invoice Header — minimal for single page */}
      <div className="hidden print:block print:mb-4">
        <div className="flex justify-between items-center border-b border-gray-300 pb-3 mb-3">
          <h1 className="text-2xl font-serif">Treasure Trove</h1>
          <div className="text-right">
            <span className="text-xl font-bold text-gray-300 uppercase tracking-wider mr-3">Invoice</span>
            <span className="font-medium">#{order.orderNumber}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:block print:space-y-3">
        
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-6 print:space-y-3">
          
          {/* Order Items */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden print:border-0 print:shadow-none">
            <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-gray-50/50 print:bg-transparent print:p-2 print:pb-1">
              <h2 className="font-medium text-gray-900">Order Items</h2>
              <span className="text-sm text-gray-500">{getOrderLines(order).length} items</span>
            </div>
            <div className="p-0">
              <ul className="divide-y divide-gray-200">
                {getOrderLines(order).map((item) => (
                  <li key={item.key} className="p-4 flex items-center gap-4 print:p-2 print:gap-2">
                    <Link
                      href={item.productSlug ? `/product/${item.productSlug}` : "#"}
                      aria-label={`Open ${item.name}`}
                      className={`w-16 h-16 relative border border-gray-200 rounded overflow-hidden bg-white flex-shrink-0 print:hidden ${item.productSlug ? "" : "pointer-events-none"}`}
                    >
                      <Image src={item.image || "/images/placeholder.jpg"} alt={item.name} fill className="object-cover" />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900">
                        {item.productSlug ? (
                          <Link href={`/product/${item.productSlug}`} className="hover:text-[#7A5833] hover:underline underline-offset-2">
                            {item.name}
                          </Link>
                        ) : (
                          item.name
                        )}
                        {item.isGift && <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider bg-green-100 text-green-700 px-1.5 py-0.5 rounded">Free gift</span>}
                      </p>
                      {item.variantName && <p className="text-xs text-gray-500">{item.variantName}</p>}
                      <p className="text-sm text-gray-500 mt-1">Qty: {item.quantity}</p>
                    </div>
                    <div className="text-right">
                      {isDelivery ? (
                        <div className="text-sm text-gray-500">From vault (paid earlier)</div>
                      ) : item.isGift ? (
                        <div className="font-medium text-green-700">FREE</div>
                      ) : (
                        <>
                          <div className="font-medium text-gray-900">₹{(item.price * item.quantity).toLocaleString('en-IN')}</div>
                          <div className="text-sm text-gray-500 mt-1">
                            {item.mrp && item.mrp > item.price && <span className="line-through text-gray-400 mr-1">₹{item.mrp.toLocaleString('en-IN')}</span>}
                            ₹{item.price.toLocaleString('en-IN')} each
                          </div>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-4 border-t border-gray-200 bg-gray-50/50 print:bg-transparent">
              {isDelivery ? (
                <div className="text-sm">
                  <div className="flex justify-between py-1 text-gray-700">
                    <span>Delivery charge{getShippingState(order) ? ` to ${getShippingState(order)}` : ''}</span>
                    <span className="font-medium">{order.shipping === 0 ? 'FREE' : `₹${order.shipping.toLocaleString('en-IN')}`}</span>
                  </div>
                  <div className="flex justify-between items-end border-t border-gray-300 pt-3 mt-2">
                    <span className="font-semibold text-gray-900">Total</span>
                    <span className="text-xl font-semibold text-gray-900">₹{order.total.toLocaleString('en-IN')}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">The items were paid for when the customer added them to their vault.</p>
                </div>
              ) : (
              <PriceBreakdown
                tone="plain"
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
                  shippingValueText: isVaultPurchase ? 'At delivery' : null,
                  total: order.total,
                }}
              />
              )}
            </div>
          </div>

          {isVaultPurchase && (
            <div className="rounded-lg border border-[#d9c7b3] bg-[#f6efe7] p-4 text-sm text-[#5b4326] print:hidden">
              <p className="font-medium mb-1">Vault purchase: nothing to ship</p>
              <p>
                The customer paid for these items and they are now in their vault. They can ask for delivery from My Vault on the website, or you can arrange it for them from the{' '}
                <Link href="/admin/vault" className="underline font-medium">Vault page</Link>. Cancelling this purchase (for example to refund it) takes the items out of the vault and puts them back in stock.
              </p>
            </div>
          )}
          {isDelivery && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 print:hidden">
              <p className="font-medium mb-1">Delivery from the customer&apos;s vault</p>
              <p>
                Ship the items below to the address on this order, add the courier tracking number, and mark it Delivered when it arrives. Marking it Delivered also marks the items as delivered in the vault.
                Cancelling it puts the items back in the vault. Stock is not changed because it was taken when the items were bought. See all vaults on the{' '}
                <Link href="/admin/vault" className="underline font-medium">Vault page</Link>.
              </p>
            </div>
          )}

          {/* Fulfillment Status — hidden when printing */}
          <form onSubmit={handleStatusSave} className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden p-6 space-y-4 print:hidden">
            <div className="flex items-center justify-between">
              <h2 className="font-medium text-gray-900">Update Status</h2>
            </div>

            <div className="flex items-start gap-4 p-4 border border-blue-100 bg-blue-50/50 rounded-md">
              <Package className="w-5 h-5 text-blue-600 flex-shrink-0 mt-2" />
              <div className="flex-1 space-y-4">
                <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  disabled={updating}
                  className="w-full bg-white border border-gray-300 rounded-md shadow-sm text-sm px-3 py-2 disabled:opacity-50"
                >
                  {isVaultPurchase ? (
                    <>
                      <option value="PENDING_PAYMENT">Pending Payment</option>
                      <option value="CONFIRMED">Confirmed (items in vault)</option>
                      <option value="CANCELLED">Cancelled</option>
                      <option value="REFUNDED">Refunded</option>
                    </>
                  ) : (
                    <>
                  <option value="PENDING">Pending</option>
                  <option value="PENDING_PAYMENT">Pending Payment</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="SHIPPED">Shipped</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="REFUNDED">Refunded</option>
                    </>
                  )}
                </select>
                </div>

                {!isVaultPurchase && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tracking number <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value.toUpperCase())}
                    disabled={updating}
                    maxLength={60}
                    autoComplete="off"
                    placeholder="e.g. D12345678"
                    className="w-full bg-white border border-gray-300 rounded-md shadow-sm text-sm px-3 py-2 font-mono tracking-wider disabled:opacity-50"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    The courier&apos;s reference code (letters and numbers). When the order is marked Shipped, the customer is emailed this number with the steps to track it on the {BRAND.courier.name} website, and it shows on their order page. Leave it empty for a hand delivery that has no tracking.
                  </p>
                  {order.trackingUrl && !order.trackingNumber && (
                    <p className="text-xs text-gray-500 mt-1">This order has an older tracking link saved: {order.trackingUrl}. Enter a number to replace it.</p>
                  )}
                </div>
                )}

                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={notifyCustomer}
                    onChange={(e) => setNotifyCustomer(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300"
                  />
                  Email the customer about this update
                </label>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={updating}
                    className="px-4 py-2 bg-gray-900 text-white rounded-md text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    {updating && <Loader2 className="w-4 h-4 animate-spin" />}
                    Save
                  </button>
                  <p className="text-xs text-gray-500">Emails go out for Confirmed, Shipped and Delivered.</p>
                </div>

                {statusMessage && (
                  <p className={`text-sm ${statusMessage.type === "success" ? "text-green-700" : "text-red-600"}`}>
                    {statusMessage.text}
                  </p>
                )}
              </div>
            </div>
          </form>
        </div>

        {/* Sidebar Column */}
        <div className="space-y-6 print:mt-6">
          
          {/* Customer Details */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden p-6 print:border-0 print:shadow-none print:p-0">
            <h2 className="font-medium text-gray-900 mb-4 border-b border-gray-100 pb-2">Customer</h2>
            <div className="space-y-4 text-sm">
              <div>
                <p className="font-medium text-base">
                  {order.customerName}
                </p>
              </div>
              
              <div>
                <p className="text-gray-500 text-xs uppercase font-medium tracking-wider mb-1">Contact</p>
                <a href={`mailto:${order.customerEmail}`} className="text-gray-900 hover:underline block">{order.customerEmail}</a>
              </div>
              
              <div>
                <p className="text-gray-500 text-xs uppercase font-medium tracking-wider mb-1">Shipping Address</p>
                {shippingAddress ? (
                  <div className="text-gray-900 leading-relaxed">
                    <p>{shippingAddress.name}</p>
                    <p>{shippingAddress.address}</p>
                    <p>{shippingAddress.city}, {shippingAddress.state} {shippingAddress.pincode}</p>
                    <p>{shippingAddress.phone}</p>
                  </div>
                ) : (
                  <p className="text-gray-500">Not provided</p>
                )}
              </div>
            </div>
          </div>

          {/* Payment Details — hidden when printing */}
          {order.payment && (
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden p-6 print:hidden">
              <h2 className="font-medium text-gray-900 mb-4 border-b border-gray-100 pb-2">Payment</h2>
              <div className="space-y-4 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Method</span>
                  <span className="font-medium text-gray-900">{pMethod.toUpperCase()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Status</span>
                  <StatusBadge status={paymentStatus as any} />
                </div>
                {order.payment.razorpayOrderId && (
                  <div className="flex flex-col gap-1">
                    <span className="text-gray-500">Razorpay Order ID</span>
                    <span className="font-mono text-xs text-gray-900 bg-gray-100 px-1 py-0.5 rounded max-w-full overflow-hidden text-ellipsis">{order.payment.razorpayOrderId}</span>
                  </div>
                )}
                {order.payment.razorpayPaymentId && (
                  <div className="flex flex-col gap-1">
                    <span className="text-gray-500">Payment ID</span>
                    <span className="font-mono text-xs text-gray-900 bg-gray-100 px-1 py-0.5 rounded max-w-full overflow-hidden text-ellipsis">{order.payment.razorpayPaymentId}</span>
                  </div>
                )}
                {order.payment.transactionId && (
                  <div className="flex flex-col gap-1">
                    <span className="text-gray-500">Legacy Tx ID</span>
                    <span className="font-mono text-xs text-gray-900 bg-gray-100 px-1 py-0.5 rounded max-w-full overflow-hidden text-ellipsis">{order.payment.transactionId}</span>
                  </div>
                )}
                {order.payment.refundedAmount > 0 && (
                   <div className="flex justify-between items-center text-orange-600 font-medium pt-2 border-t border-gray-100">
                     <span>Refunded</span>
                     <span>₹{order.payment.refundedAmount.toLocaleString('en-IN')}</span>
                   </div>
                )}

                {(rawPaymentStatus === 'CAPTURED' || rawPaymentStatus === 'PARTIALLY_REFUNDED') && order.payment.razorpayPaymentId && (
                  <div className="pt-4 border-t border-gray-100">
                     <button 
                        onClick={async () => {
                           if (confirm(`Are you sure you want to refund this order?`)) {
                               try {
                                   const res = await fetch('/api/admin/refunds', {
                                       method: 'POST',
                                       headers: { 'Content-Type': 'application/json' },
                                       body: JSON.stringify({ orderId: order.id })
                                   });
                                   const data = await res.json();
                                   if (data.success) {
                                       alert('Refund initiated successfully');
                                       window.location.reload();
                                   } else {
                                       alert(data.error || 'Failed to initiate refund');
                                   }
                               } catch (err) {
                                   alert('Error connecting to refund service');
                               }
                           }
                        }}
                        className="w-full px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                     >
                       Initiate Full Refund
                     </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Print-only footer */}
      <div className="hidden print:block mt-6 pt-3 border-t border-gray-200 text-center text-xs text-gray-500">
        <p>Thank you for shopping with Treasure Trove.</p>
        <p>This is a computer generated invoice and does not require a signature.</p>
      </div>
    </div>
  );
}
