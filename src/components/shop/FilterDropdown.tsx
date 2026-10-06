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
}

export function FilterDropdown({ label, options, selectedValues, onChange }: FilterDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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
            {options.length === 0 ? (
              <div className="px-4 py-2 text-sm text-gray-500">No options</div>
            ) : (
              options.map((option) => {
                const isSelected = selectedValues.includes(option.id);
                return (
                  <button
                    key={option.id}
                    onClick={() => onChange(option.id)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-left hover:bg-gray-50 transition-colors"
                  >
                    <div className={`w-4 h-4 border flex items-center justify-center rounded-sm transition-colors ${isSelected ? 'bg-brand-charcoal border-brand-charcoal' : 'border-gray-300'}`}>
                      {isSelected && <Check className="w-3 h-3 text-white" />}
                    </div>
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
