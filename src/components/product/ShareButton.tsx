"use client";

import { useState, useRef, useEffect } from "react";
import { Share2, Link2, Check, Mail, X } from "lucide-react";

interface ShareButtonProps {
  title: string;
  /** Product page path, e.g. /product/titan-bracelet */
  path: string;
}

// Opens the phone/computer's own share sheet (Instagram, WhatsApp, Messages, …) when the browser
// supports it; otherwise shows a small menu with the common apps and "Copy link".
export function ShareButton({ title: rawTitle, path }: ShareButtonProps) {
  // Product names can carry stray spaces from data entry
  const title = rawTitle.replace(/\s+/g, " ").trim();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const shareText = `Check out ${title} from Treasure Trove by Gurasim`;
  const getUrl = () => `${window.location.origin}${path}`;

  const handleShare = async () => {
    const url = getUrl();
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: shareText, url });
        return;
      } catch (error: any) {
        if (error?.name === "AbortError") return; // the person closed the share sheet
        // Any other failure: fall through to the menu
      }
    }
    setOpen((o) => !o);
  };

  const copyLink = async () => {
    const url = getUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Older browsers: select-and-copy fallback
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const url = typeof window !== "undefined" ? getUrl() : path;
  const text = encodeURIComponent(shareText);
  const encodedUrl = encodeURIComponent(url);
  const targets = [
    { label: "WhatsApp", href: `https://wa.me/?text=${text}%20${encodedUrl}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { label: "Telegram", href: `https://t.me/share/url?url=${encodedUrl}&text=${text}` },
    { label: "X (Twitter)", href: `https://twitter.com/intent/tweet?text=${text}&url=${encodedUrl}` },
    { label: "Pinterest", href: `https://pinterest.com/pin/create/button/?url=${encodedUrl}&description=${text}` },
  ];

  return (
    <div className="relative inline-block" ref={ref}>
      <button
        type="button"
        onClick={handleShare}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.15em] uppercase text-gray-600 hover:text-brand-charcoal transition-colors"
      >
        <Share2 className="w-4 h-4" /> Share
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full mt-2 z-30 w-60 bg-white border border-gray-200 shadow-soft rounded-md py-2"
        >
          <div className="flex items-center justify-between px-4 pb-2 mb-1 border-b border-gray-100">
            <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">Share this piece</span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-gray-400 hover:text-gray-900">
              <X className="w-4 h-4" />
            </button>
          </div>
          {targets.map((t) => (
            <a
              key={t.label}
              role="menuitem"
              href={t.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              {t.label}
            </a>
          ))}
          <a
            role="menuitem"
            href={`mailto:?subject=${encodeURIComponent(title)}&body=${text}%20${encodedUrl}`}
            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <Mail className="w-4 h-4" /> Email
          </a>
          <button
            type="button"
            role="menuitem"
            onClick={copyLink}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 text-left"
          >
            {copied ? <Check className="w-4 h-4 text-green-600" /> : <Link2 className="w-4 h-4" />}
            {copied ? "Link copied!" : "Copy link (for Instagram & more)"}
          </button>
        </div>
      )}
    </div>
  );
}
