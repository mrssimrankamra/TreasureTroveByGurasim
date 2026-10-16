// Tracking numbers: the reference code the courier gives for a parcel (letters and digits). The store owner types it in
// when marking an order as shipped; the customer is emailed it, with the courier's page where it can be looked up.
// Pure functions, safe to use from both server and client code.

import { BRAND } from "@/config/brand";

/** The courier's public page where a customer pastes the tracking number */
export const COURIER_NAME = BRAND.courier.name;
export const COURIER_TRACKING_PAGE = BRAND.courier.trackingPageUrl;

const PATTERN = /^[A-Z0-9][A-Z0-9\-/]{2,39}$/;

/** Tidy what was typed: surrounding and inner spaces removed, capital letters. Empty string when nothing was typed. */
export function normalizeTrackingNumber(raw: unknown): string {
  return String(raw ?? "").replace(/\s+/g, "").toUpperCase();
}

export function isValidTrackingNumber(normalized: string): boolean {
  return PATTERN.test(normalized);
}

export const TRACKING_NUMBER_HELP = "Letters and numbers only (a hyphen is fine), 3 to 40 characters. For example D12345678.";
