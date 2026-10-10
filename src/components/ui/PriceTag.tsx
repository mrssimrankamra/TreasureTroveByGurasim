import { cn } from "@/lib/utils";
import { percentLabel } from "@/lib/pricing";

/**
 * A price with its MRP and discount: ₹449 ~~₹599~~ 25% off.
 * Shows just the price when the product has no discount.
 */
export function PriceTag({
  price,
  originalPrice,
  quantity = 1,
  className,
  priceClassName,
  showPercent = true,
}: {
  price: number;
  originalPrice?: number | null;
  /** multiplies both amounts (for a line total); the percentage stays the same */
  quantity?: number;
  className?: string;
  priceClassName?: string;
  showPercent?: boolean;
}) {
  const mrp = originalPrice && originalPrice > price ? originalPrice : null;
  const inr = (n: number) => `₹${(n * quantity).toLocaleString("en-IN")}`;

  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span className={cn("font-medium", priceClassName)}>{inr(price)}</span>
      {mrp && (
        <>
          <span className="text-xs text-gray-400 line-through">{inr(mrp)}</span>
          {showPercent && (
            <span className="text-[11px] font-semibold text-green-700 bg-green-50 px-1.5 py-0.5 rounded-sm whitespace-nowrap">
              {percentLabel(mrp - price, mrp)} off
            </span>
          )}
        </>
      )}
    </div>
  );
}
