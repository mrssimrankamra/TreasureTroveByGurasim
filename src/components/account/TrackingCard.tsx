"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Truck } from "lucide-react";
import { COURIER_NAME, COURIER_TRACKING_PAGE } from "@/lib/tracking";

/** The tracking number of a shipped order, with the steps to look it up on the courier's website. */
export function TrackingCard({ trackingNumber }: { trackingNumber: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the number is shown, so it can be selected by hand */
    }
  };

  return (
    <div className="bg-[#faf6f1] border border-[#e5d5c0] p-5">
      <h2 className="text-lg font-medium text-brand-charcoal mb-3 flex items-center gap-2">
        <Truck className="w-5 h-5" /> Track your order
      </h2>
      <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">Your tracking number ({COURIER_NAME})</p>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <span className="font-mono text-2xl font-bold tracking-widest text-[#7A5833] break-all">{trackingNumber}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 bg-white text-xs hover:border-[#2d2d2d]"
        >
          {copied ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}
        </button>
      </div>
      <ol className="text-sm text-gray-700 space-y-1 list-decimal pl-5 mb-4">
        <li>Copy your tracking number above.</li>
        <li>Open the {COURIER_NAME} tracking page with the button below.</li>
        <li>Paste the number in the tracking box and press Track.</li>
      </ol>
      <a
        href={COURIER_TRACKING_PAGE}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 px-4 py-2 bg-[#2d2d2d] text-white text-sm hover:bg-[#1a1a1a]"
      >
        Track on {COURIER_NAME} <ExternalLink className="w-4 h-4" />
      </a>
      <p className="text-xs text-gray-500 mt-3">If it does not show up yet, check again after a few hours. Courier updates can take a little while to appear.</p>
    </div>
  );
}
