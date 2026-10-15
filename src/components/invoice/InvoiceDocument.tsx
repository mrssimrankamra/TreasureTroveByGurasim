import { BRAND } from "@/config/brand";
import { PriceBreakdown } from "@/components/ui/PriceBreakdown";
import { getOrderLines } from "@/lib/order-lines";
import { getShippingState, percentLabel } from "@/lib/pricing";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const PAID = ["captured", "paid", "success", "completed"];

/**
 * The printed bill. Used by both the admin and the customer invoice pages so they always match.
 * The sheet has its own padding and is printed on a zero-margin page (see globals.css), which is what
 * stops the browser from adding its own header and footer (page title, date and the page address).
 */
export function InvoiceDocument({ order }: { order: any }) {
  let address: any = null;
  try {
    address = order.shippingAddress
      ? typeof order.shippingAddress === "string"
        ? JSON.parse(order.shippingAddress)
        : order.shippingAddress
      : null;
  } catch {
    address = null;
  }
  const payment = order.payment;
  const lines = getOrderLines(order);
  const paid = payment ? PAID.includes(String(payment.status || "").toLowerCase()) : false;
  const th = "py-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider";
  // A vault purchase ships nothing yet; a vault delivery ships items that were paid for earlier and only charges delivery
  const isVaultPurchase = order.kind === "VAULT";
  const isDelivery = order.kind === "VAULT_DELIVERY";

  return (
    <div className="invoice-sheet mx-auto bg-white text-gray-900 w-full max-w-[210mm] px-6 py-8 sm:px-[14mm] sm:py-[12mm] print:px-[14mm] print:py-[12mm] text-[13px] leading-snug">
      {/* Letterhead */}
      <div className="flex items-start justify-between gap-6 pb-5 border-b-2 border-[#2d2d2d]">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Treasure Trove by Gurasim" width={60} height={60} />
          <div>
            <h1 className="text-2xl font-serif tracking-wide text-[#2d2d2d]">Treasure Trove</h1>
            <p className="text-xs italic text-[#A67C1E]">by Gurasim</p>
            <p className="text-[11px] text-gray-500 mt-1">Sirsa, Haryana, India</p>
            <p className="text-[11px] text-gray-500">
              {BRAND.contact.email} · {BRAND.contact.phone}
            </p>
          </div>
        </div>
        <div className="text-right">
          <h2 className="text-3xl font-bold tracking-[0.2em] text-[#2d2d2d]">INVOICE</h2>
          <p className="mt-2 text-xs text-gray-500">Invoice / Order No.</p>
          <p className="font-semibold">{order.orderNumber}</p>
          <p className="mt-1.5 text-xs text-gray-500">Date</p>
          <p className="font-medium">{formatDate(order.date)}</p>
        </div>
      </div>

      {/* Billed to / Ship to / Payment */}
      <div className="grid grid-cols-3 gap-6 py-5">
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5">Billed to</h3>
          <p className="font-semibold">{order.customerName}</p>
          <p className="text-gray-600 break-all">{order.customerEmail}</p>
          {address?.phone && <p className="text-gray-600">{address.phone}</p>}
        </div>
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5">Ship to</h3>
          {isVaultPurchase ? (
            <p className="text-gray-500">Items kept in the customer&apos;s vault. Delivered later on request.</p>
          ) : address ? (
            <div className="text-gray-600">
              <p className="font-semibold text-gray-900">{address.name}</p>
              <p>{address.address}</p>
              <p>
                {[address.city, address.state].filter(Boolean).join(", ")} {address.pincode}
              </p>
            </div>
          ) : (
            <p className="text-gray-500">No shipping address</p>
          )}
        </div>
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5">Payment</h3>
          {payment ? (
            <div className="text-gray-600">
              <p>
                <span
                  className={`inline-block px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider rounded-sm ${
                    paid ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {paid ? "Paid" : String(payment.status || "Pending")}
                </span>
              </p>
              <p className="mt-1">
                Method: <span className="font-medium text-gray-900">{String(payment.method || "").toUpperCase()}</span>
              </p>
              {payment.transactionId && <p className="break-all text-[11px]">Ref: {payment.transactionId}</p>}
            </div>
          ) : (
            <p className="text-gray-500">—</p>
          )}
        </div>
      </div>

      {/* Items */}
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-[#2d2d2d] text-white text-left">
            <th className={`${th} w-8`}>#</th>
            <th className={th}>Item</th>
            <th className={`${th} text-center`}>Qty</th>
            <th className={`${th} text-right`}>MRP</th>
            <th className={`${th} text-right`}>Discount</th>
            <th className={`${th} text-right`}>Price</th>
            <th className={`${th} text-right`}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((item, i) => {
            const hasMrp = !!item.mrp && item.mrp > 0;
            const off = hasMrp && !item.isGift && item.mrp! > item.price ? percentLabel(item.mrp! - item.price, item.mrp!) : "";
            return (
              <tr key={item.key} className="border-b border-gray-200 break-inside-avoid">
                <td className="py-2.5 px-3 text-gray-500">{i + 1}</td>
                <td className="py-2.5 px-3">
                  <span className="font-medium">{item.name}</span>
                  {item.variantName && <span className="text-gray-500"> ({item.variantName})</span>}
                  {item.isGift && (
                    <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider bg-green-100 text-green-800 px-1.5 py-0.5 rounded-sm">
                      Free gift
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-center">{item.quantity}</td>
                {isDelivery ? (
                  <td className="py-2.5 px-3 text-right text-gray-500" colSpan={4}>From the customer&apos;s vault (paid earlier)</td>
                ) : (
                  <>
                    <td className="py-2.5 px-3 text-right text-gray-500">{hasMrp ? inr(item.mrp!) : "—"}</td>
                    <td className="py-2.5 px-3 text-right text-green-700">{item.isGift ? "100%" : off || "—"}</td>
                    <td className="py-2.5 px-3 text-right">{item.isGift ? "FREE" : inr(item.price)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold">{item.isGift ? "FREE" : inr(item.price * item.quantity)}</td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Totals */}
      <div className="flex justify-end mt-5 break-inside-avoid">
        <div className="w-[55%] sm:w-[48%] border border-gray-300 p-4">
          {isDelivery ? (
            <div className="text-sm">
              <div className="flex justify-between py-1 text-gray-700">
                <span>Delivery charge{getShippingState(order) ? ` to ${getShippingState(order)}` : ""}</span>
                <span className="font-medium">{order.shipping === 0 ? "FREE" : inr(order.shipping)}</span>
              </div>
              <div className="flex justify-between items-end border-t border-gray-300 pt-3 mt-2">
                <span className="font-semibold text-gray-900">Total</span>
                <span className="font-serif text-xl font-semibold text-gray-900">{inr(order.total)}</span>
              </div>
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
              shippingState: isVaultPurchase ? null : getShippingState(order),
              discount: order.discount,
              shipping: order.shipping,
              shippingValueText: isVaultPurchase ? "At delivery" : null,
              total: order.total,
            }}
          />
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-10 pt-4 border-t border-gray-300 text-center text-[11px] text-gray-500 break-inside-avoid">
        <p className="font-medium text-gray-700">Thank you for shopping with Treasure Trove by Gurasim.</p>
        <p className="mt-0.5">This is a computer-generated invoice and does not require a signature.</p>
        <p className="mt-0.5">
          Questions about your order? {BRAND.contact.email} · {BRAND.contact.phone}
        </p>
      </div>
    </div>
  );
}
