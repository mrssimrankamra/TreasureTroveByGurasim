"use client";

/** The bar text comes from the server with the page, so showing it costs no extra request. */
export function PromoBanner({ initialMessages }: { initialMessages: string[] }) {
  // Repeat messages multiple times so the CSS marquee can scroll continuously without empty spaces
  const displayMessages = initialMessages.length > 0 ? initialMessages : ['TREASURE TROVE BY GURASIM'];
  const repeatedMessages = [...displayMessages, ...displayMessages, ...displayMessages, ...displayMessages, ...displayMessages, ...displayMessages];

  return (
    <div className="bg-[#2d2d2d] text-white text-[11px] md:text-xs py-2 tracking-widest font-medium overflow-hidden h-8 md:h-9 flex items-center relative z-50">
      <div className="animate-marquee hover:animation-play-state-paused flex items-center gap-16 md:gap-32 w-max">
        {repeatedMessages.map((msg, idx) => (
          <span key={idx} className="uppercase whitespace-nowrap">
            {msg}
          </span>
        ))}
      </div>
    </div>
  );
}
