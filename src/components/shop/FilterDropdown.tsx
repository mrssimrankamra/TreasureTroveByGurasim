"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

interface Option {
  id: string;
  label: string;
}

interface FilterDropdownProps {
  label: string;
  options: Option[];
  selectedValues: string[];
  onChange: (value: string) => void;
  /** Pick one option at a time: choosing it applies it and closes the list (the "All" row clears it). Default: tick any number. */
  single?: boolean;
  /** Single mode: what the first row is called, and what it does (clear the choice) */
  allLabel?: string;
  onClear?: () => void;
}

export function FilterDropdown({ label, options, selectedValues, onChange, single = false, allLabel = "All", onClear }: FilterDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close when tapping or clicking outside. "pointerdown" covers touch screens too: on an iPhone, tapping an empty part of the
  // page does not send a mouse event, so listening for "mousedown" alone left the list open with no way to close it.
  useEffect(() => {
    if (!isOpen) return;
    function handleOutside(event: Event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    const closeOnEscape = (e: KeyboardEvent) => e.key === "Escape" && setIsOpen(false);
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    // Raised while open so the list sits above sibling dropdowns (e.g. "Sort By") that share z-20
    <div className={`relative ${isOpen ? "z-40" : "z-20"}`} ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 text-sm font-medium transition-colors border px-4 py-2 rounded-full ${selectedValues.length > 0 ? 'border-brand-gold bg-brand-gold/5 text-brand-charcoal' : 'border-gray-200 hover:border-brand-gold text-gray-700'}`}
      >
        {label}
        {selectedValues.length > 0 && (
          <span className="bg-brand-charcoal text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
            {selectedValues.length}
          </span>
        )}
        <ChevronDown className="w-4 h-4 text-gray-400" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className="absolute left-0 top-full mt-2 w-56 bg-white shadow-soft py-2 flex flex-col border border-gray-100 rounded-lg max-h-[300px] overflow-y-auto"
          >
            {single && options.length > 0 && (
              <button
                onClick={() => {
                  onClear?.();
                  setIsOpen(false);
                }}
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-left hover:bg-gray-50 transition-colors"
              >
                <div className={`w-4 h-4 border rounded-full flex items-center justify-center transition-colors ${selectedValues.length === 0 ? 'border-brand-charcoal' : 'border-gray-300'}`}>
                  {selectedValues.length === 0 && <div className="w-2 h-2 rounded-full bg-brand-charcoal" />}
                </div>
                <span className="flex-1 font-medium">{allLabel}</span>
              </button>
            )}
            {options.length === 0 ? (
              <div className="px-4 py-2 text-sm text-gray-500">No options</div>
            ) : (
              options.map((option) => {
                const isSelected = selectedValues.includes(option.id);
                return (
                  <button
                    key={option.id}
                    onClick={() => {
                      onChange(option.id);
                      if (single) setIsOpen(false);
                    }}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-left hover:bg-gray-50 transition-colors"
                  >
                    {single ? (
                      <div className={`w-4 h-4 border rounded-full flex items-center justify-center transition-colors ${isSelected ? 'border-brand-charcoal' : 'border-gray-300'}`}>
                        {isSelected && <div className="w-2 h-2 rounded-full bg-brand-charcoal" />}
                      </div>
                    ) : (
                      <div className={`w-4 h-4 border flex items-center justify-center rounded-sm transition-colors ${isSelected ? 'bg-brand-charcoal border-brand-charcoal' : 'border-gray-300'}`}>
                        {isSelected && <Check className="w-3 h-3 text-white" />}
                      </div>
                    )}
                    <span className="flex-1">{option.label}</span>
                  </button>
                );
              })
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
