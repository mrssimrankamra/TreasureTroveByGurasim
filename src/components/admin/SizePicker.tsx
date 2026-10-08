"use client";

import { SizeConfig, sortSizes } from "@/data/sizes";

/**
 * Tick-box sizes for a bracelet category: the regular sizes, then the exception sizes (dashed).
 * Sizes already set on a product that are no longer on the list stay visible so they can be removed.
 */
export function SizePicker({
  config,
  selected,
  onToggle,
}: {
  config: SizeConfig;
  selected: string[];
  onToggle: (size: string) => void;
}) {
  const known = [...config.regular, ...config.exceptions];
  const others = sortSizes(selected.filter((s) => !known.includes(s)));

  const chip = (size: string, style: "regular" | "exception" | "other") => {
    const checked = selected.includes(size);
    return (
      <label
        key={size}
        className={`cursor-pointer select-none px-4 py-2 border rounded-md text-sm font-medium transition-colors ${
          style !== "regular" && !checked ? "border-dashed" : ""
        } ${
          checked
            ? "bg-brand-charcoal text-white border-brand-charcoal"
            : "bg-white text-gray-700 border-gray-300 hover:border-brand-charcoal"
        }`}
      >
        <input type="checkbox" className="sr-only" checked={checked} onChange={() => onToggle(size)} />
        {size}
      </label>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">{config.regular.map((s) => chip(s, "regular"))}</div>
      {config.exceptions.length > 0 && (
        <div>
          <p className="text-xs text-gray-500 mb-2">Exceptions — only for pieces that go beyond the usual range:</p>
          <div className="flex flex-wrap gap-2">{config.exceptions.map((s) => chip(s, "exception"))}</div>
        </div>
      )}
      {others.length > 0 && (
        <div>
          <p className="text-xs text-gray-500 mb-2">Also set on this product:</p>
          <div className="flex flex-wrap gap-2">{others.map((s) => chip(s, "other"))}</div>
        </div>
      )}
    </div>
  );
}
