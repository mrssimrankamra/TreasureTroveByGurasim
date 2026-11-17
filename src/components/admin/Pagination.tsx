"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageList } from "@/lib/pagination";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  /** e.g. "orders", used in "Showing 1–20 of 134 orders" */
  noun?: string;
}

/** "Showing 1–20 of 134" with Previous / Next and page numbers, for the admin lists. Renders nothing for an empty list. */
export function Pagination({ page, pageSize, total, onPage, noun = "results" }: PaginationProps) {
  if (total <= 0) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  const btn = "min-w-9 h-9 px-2 inline-flex items-center justify-center rounded-md text-sm border transition-colors";

  return (
    <nav aria-label="Pages" className="px-4 py-3 border-t border-gray-200 bg-gray-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
      <p className="text-sm text-gray-500">
        Showing <span className="font-medium text-gray-900">{from}–{to}</span> of <span className="font-medium text-gray-900">{total.toLocaleString("en-IN")}</span> {noun}
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPage(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
            className={`${btn} border-gray-300 text-gray-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-transparent`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          {pageList(page, pages).map((item, i) =>
            item === "…" ? (
              <span key={`gap-${i}`} aria-hidden="true" className="w-6 text-center text-gray-400 select-none">…</span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPage(item)}
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
                className={`${btn} ${item === page ? "bg-[#2d2d2d] border-[#2d2d2d] text-white" : "border-transparent text-gray-600 hover:bg-white hover:border-gray-300"}`}
              >
                {item}
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => onPage(page + 1)}
            disabled={page >= pages}
            aria-label="Next page"
            className={`${btn} border-gray-300 text-gray-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-transparent`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </nav>
  );
}
