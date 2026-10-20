"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export interface LightboxPhoto {
  url: string;
  label?: string | null;
}

/** A photo shown large over the page, with next/previous when there are several. Closes on Escape, the X, or a click outside. */
export function ImageLightbox({
  photos,
  index,
  onIndexChange,
  onClose,
  title,
}: {
  photos: LightboxPhoto[];
  index: number;
  onIndexChange: (i: number) => void;
  onClose: () => void;
  title?: string;
}) {
  const many = photos.length > 1;
  const photo = photos[Math.min(Math.max(index, 0), photos.length - 1)];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (many && e.key === "ArrowRight") onIndexChange((index + 1) % photos.length);
      if (many && e.key === "ArrowLeft") onIndexChange((index - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [index, many, photos.length, onClose, onIndexChange]);

  if (!photo) return null;

  // Rendered at the top level of the page so nothing (like the sticky header) can paint over it
  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-black/85 flex flex-col items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title || "Photo"}
      onClick={onClose}
    >
      <button type="button" aria-label="Close photo" onClick={onClose} className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 text-gray-800 flex items-center justify-center hover:bg-white">
        <X className="w-5 h-5" />
      </button>

      <div className="relative w-full max-w-3xl h-[75vh]" onClick={(e) => e.stopPropagation()}>
        <Image src={photo.url} alt={photo.label || title || "Photo"} fill sizes="(max-width: 768px) 95vw, 768px" className="object-contain" priority />
        {many && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => onIndexChange((index - 1 + photos.length) % photos.length)}
              className="absolute left-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-gray-800 flex items-center justify-center hover:bg-white"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => onIndexChange((index + 1) % photos.length)}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-gray-800 flex items-center justify-center hover:bg-white"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      <div className="mt-3 text-center text-white" onClick={(e) => e.stopPropagation()}>
        {(title || photo.label) && (
          <p className="text-sm font-medium">
            {title}
            {title && photo.label ? " · " : ""}
            {photo.label}
          </p>
        )}
        {many && (
          <p className="text-xs text-white/70 mt-0.5">
            {index + 1} of {photos.length}
          </p>
        )}
      </div>
    </div>,
    document.body
  );
}
