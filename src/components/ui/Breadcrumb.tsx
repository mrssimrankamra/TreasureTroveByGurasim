import Link from "next/link";
import { ChevronRight } from "lucide-react";
import React from "react";

interface BreadcrumbProps {
  items: { label: string; href?: string }[];
}

export function Breadcrumb({ items }: BreadcrumbProps) {
  return (
    <nav className="flex flex-wrap items-center gap-y-1 text-sm text-gray-500 mb-8">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <React.Fragment key={item.label}>
            {item.href && !isLast ? (
              <Link
                href={item.href}
                className="hover:text-brand-charcoal transition-colors"
              >
                {item.label}
              </Link>
            ) : (
              <span className={isLast ? "text-brand-charcoal font-medium" : ""}>
                {item.label}
              </span>
            )}
            {!isLast && <ChevronRight className="w-3.5 h-3.5 mx-1.5 md:w-4 md:h-4 md:mx-2 text-gray-400 shrink-0" />}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
