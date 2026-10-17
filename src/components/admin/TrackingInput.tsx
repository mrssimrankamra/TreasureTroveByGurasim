"use client";

import { BRAND } from "@/config/brand";
import { isValidTrackingNumber, normalizeTrackingNumber, TRACKING_NUMBER_HELP } from "@/lib/tracking";

/**
 * How the customer is told where their parcel is. The store owner picks one:
 *  - a tracking CODE (the courier's reference number): the customer is emailed the code with the steps to look it up on the courier's website
 *  - a tracking LINK: the customer is emailed the link and uses it directly
 */
export interface TrackingValue {
  method: "code" | "link";
  code: string;
  link: string;
}

export const EMPTY_TRACKING: TrackingValue = { method: "code", code: "", link: "" };

export function trackingFromOrder(o: { trackingNumber?: string | null; trackingUrl?: string | null }): TrackingValue {
  const code = o.trackingNumber || "";
  const link = o.trackingUrl || "";
  return { method: !code && link ? "link" : "code", code, link };
}

/** What to send to the server: the chosen kind, with the other one cleared so only one is ever kept. */
export function trackingPayload(v: TrackingValue): { trackingNumber: string; trackingUrl: string } {
  return v.method === "code"
    ? { trackingNumber: normalizeTrackingNumber(v.code), trackingUrl: "" }
    : { trackingNumber: "", trackingUrl: v.link.trim() };
}

/** A message when what was typed can't be saved, otherwise null. An empty box is fine (no tracking). */
export function trackingError(v: TrackingValue): string | null {
  if (v.method === "code") {
    const code = normalizeTrackingNumber(v.code);
    if (code && !isValidTrackingNumber(code)) return `Tracking code: ${TRACKING_NUMBER_HELP}`;
  } else if (v.link.trim() && !/^https?:\/\/\S+$/i.test(v.link.trim())) {
    return "Tracking link must start with http:// or https://";
  }
  return null;
}

export function TrackingInput({
  value,
  onChange,
  disabled,
}: {
  value: TrackingValue;
  onChange: (v: TrackingValue) => void;
  disabled?: boolean;
}) {
  const tab = (m: "code" | "link", label: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={value.method === m}
      disabled={disabled}
      onClick={() => onChange({ ...value, method: m })}
      className={`px-3 py-1.5 text-xs font-medium border transition-colors disabled:opacity-50 ${
        value.method === m ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-600 border-gray-300 hover:border-gray-500"
      } ${m === "code" ? "rounded-l-md" : "rounded-r-md -ml-px"}`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <p className="block text-sm font-medium text-gray-700 mb-1">
        Tracking <span className="text-gray-400 font-normal">(optional)</span>
      </p>
      <div className="inline-flex mb-2" role="radiogroup" aria-label="How to share tracking">
        {tab("code", "Tracking code")}
        {tab("link", "Tracking link")}
      </div>

      {value.method === "code" ? (
        <>
          <input
            type="text"
            value={value.code}
            onChange={(e) => onChange({ ...value, code: e.target.value.toUpperCase() })}
            disabled={disabled}
            maxLength={60}
            autoComplete="off"
            placeholder="e.g. D12345678"
            aria-label="Tracking code"
            className="w-full bg-white border border-gray-300 rounded-md shadow-sm text-sm px-3 py-2 font-mono tracking-wider disabled:opacity-50"
          />
          <p className="text-xs text-gray-500 mt-1">
            The courier&apos;s reference code (letters and numbers). The customer is emailed the code with the steps to track it on the {BRAND.courier.name} website, and it shows on their order page.
          </p>
        </>
      ) : (
        <>
          <input
            type="url"
            value={value.link}
            onChange={(e) => onChange({ ...value, link: e.target.value })}
            disabled={disabled}
            maxLength={1000}
            autoComplete="off"
            placeholder="https://courier.com/track/AWB123456"
            aria-label="Tracking link"
            className="w-full bg-white border border-gray-300 rounded-md shadow-sm text-sm px-3 py-2 disabled:opacity-50"
          />
          <p className="text-xs text-gray-500 mt-1">
            A link that opens the tracking for this parcel. The customer is emailed the link and sees it on their order page.
          </p>
        </>
      )}
      <p className="text-xs text-gray-400 mt-1">Leave it empty for a hand delivery that has no tracking.</p>
    </div>
  );
}
