import { cn } from "@/lib/utils";
import { percentLabel } from "@/lib/pricing";

export interface PriceBreakdownData {
  /** Total of the original (MRP) prices. Missing on orders placed before the breakdown was recorded. */
  mrpTotal?: number | null;
  /** Total of the selling prices (MRP minus the product discounts) */
  subtotal: number;
  firstOrderDiscount?: number | null;
  /** The first-order percentage; worked out from the amount when not given */
  firstOrderPercent?: number | null;
  couponDiscount?: number | null;
  couponCode?: string | null;
  /** What the coupon gives, e.g. "20% off" */
  couponLabel?: string | null;
  /** Combined extra discount. Only used for older orders that don't have the split above. */
  discount?: number | null;
  shipping: number;
  /** The state the order ships to, e.g. "Haryana" */
  shippingState?: string | null;
  /** Extra text under the shipping line, e.g. "Free shipping coupon (CODE)" */
  shippingNote?: string | null;
  /** shown instead of the shipping amount, e.g. "At delivery" for a vault purchase (shipping is paid later) */
  shippingValueText?: string | null;
  total: number;
}

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * The price breakdown used on checkout, order pages, invoices and the admin:
 * MRP → discount on MRP (%) → subtotal → first-order discount (%) → coupon → shipping → final amount.
 */
export function PriceBreakdown({
  data,
  tone = "store",
  totalLabel = "Total",
  className,
}: {
  data: PriceBreakdownData;
  /** "store" = customer pages, "plain" = invoices / admin (neutral colours) */
  tone?: "store" | "plain";
  totalLabel?: string;
  className?: string;
}) {
  const { mrpTotal, subtotal, shipping, total } = data;
  const productDiscount = mrpTotal && mrpTotal > subtotal ? mrpTotal - subtotal : 0;
  const first = data.firstOrderDiscount || 0;
  const coupon = data.couponDiscount || 0;
  // Older orders only know the combined discount
  const legacyExtra = data.firstOrderDiscount == null && data.couponDiscount == null ? data.discount || 0 : 0;
  const saved = productDiscount + first + coupon + legacyExtra;

  const mrpPercent = mrpTotal ? percentLabel(productDiscount, mrpTotal) : "";
  const firstPercent = first > 0 ? (data.firstOrderPercent ? `${data.firstOrderPercent}%` : percentLabel(first, subtotal)) : "";
  const hasExtras = first > 0 || coupon > 0 || legacyExtra > 0;

  const green = tone === "store" ? "text-green-600" : "text-green-700";
  const muted = tone === "store" ? "text-gray-600" : "text-gray-500";
  const hint = "text-xs text-gray-400 font-normal";

  const Row = ({ label, value, className: c }: { label: React.ReactNode; value: React.ReactNode; className?: string }) => (
    <div className={cn("flex justify-between items-start gap-4", c)}>
      <span>{label}</span>
      <span className="font-medium whitespace-nowrap">{value}</span>
    </div>
  );

  return (
    <div className={cn("text-sm", className)}>
      <div className={cn("space-y-3 pb-4", muted)}>
        {mrpTotal ? (
          <>
            <Row label="Total MRP" value={inr(mrpTotal)} className="text-gray-900" />
            {productDiscount > 0 && (
              <Row
                label={<>Discount on MRP{mrpPercent && <span className={cn("ml-1", hint)}>({mrpPercent} off)</span>}</>}
                value={`-${inr(productDiscount)}`}
                className={green}
              />
            )}
            {/* The price after the product discount, before any extra discount */}
            {productDiscount > 0 && hasExtras && <Row label="Subtotal" value={inr(subtotal)} className="text-gray-900" />}
          </>
        ) : (
          <Row label="Subtotal" value={inr(subtotal)} className="text-gray-900" />
        )}
        {first > 0 && (
          <Row
            label={<>First order discount{firstPercent && <span className={cn("ml-1", hint)}>({firstPercent})</span>}</>}
            value={`-${inr(first)}`}
            className={green}
          />
        )}
        {coupon > 0 && (
          <Row
            label={
              <>
                Coupon{data.couponCode ? ` ${data.couponCode}` : ""}
                {data.couponLabel && <span className={cn("ml-1", hint)}>({data.couponLabel})</span>}
              </>
            }
            value={`-${inr(coupon)}`}
            className={green}
          />
        )}
        {legacyExtra > 0 && <Row label="Discount" value={`-${inr(legacyExtra)}`} className={green} />}
        <Row
          label={
            <>
              Shipping{data.shippingState ? ` to ${data.shippingState}` : ""}
              {data.shippingNote && <span className={cn("block", hint)}>{data.shippingNote}</span>}
            </>
          }
          value={data.shippingValueText ? <span className={muted}>{data.shippingValueText}</span> : shipping === 0 ? <span className={green}>FREE</span> : inr(shipping)}
          className="text-gray-900"
        />
      </div>

      <div className="flex justify-between items-end border-t border-gray-300 pt-4">
        <span className="font-semibold text-gray-900">{totalLabel}</span>
        <span className="font-serif text-2xl font-semibold text-gray-900">{inr(total)}</span>
      </div>
      {saved > 0 && (
        <p className={cn("text-xs font-medium mt-2 text-right", green)}>
          You saved {inr(saved)}
          {mrpTotal ? ` (${percentLabel(saved, mrpTotal)} of MRP)` : ""} on this order
        </p>
      )}
    </div>
  );
}
