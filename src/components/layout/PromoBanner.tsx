"use client";

import { useState, useEffect } from 'react';

export function PromoBanner() {
  const [messages, setMessages] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchMessages() {
      try {
        const res = await fetch('/api/promo-messages');
        const data = await res.json();
        if (data.messages && data.messages.length > 0) {
          setMessages(data.messages);
        } else {
          setMessages(['TREASURE TROVE BY GURASIM']);
        }
      } catch (error) {
        setMessages(['TREASURE TROVE BY GURASIM']);
      } finally {
        setIsLoading(false);
      }
    }
    fetchMessages();
  }, []);

  // Repeat messages multiple times so the CSS marquee can scroll continuously without empty spaces
  const displayMessages = messages.length > 0 ? messages : ['TREASURE TROVE BY GURASIM'];
  const repeatedMessages = [...displayMessages, ...displayMessages, ...displayMessages, ...displayMessages, ...displayMessages, ...displayMessages];

  if (isLoading) {
    // Neutral placeholder: the real offers (e.g. the free-shipping amount) come from the admin settings
    return (
      <div className="bg-[#2d2d2d] text-white text-[11px] md:text-xs py-2 tracking-widest font-medium overflow-hidden h-8 md:h-9 flex items-center justify-center relative z-50">
        <span className="uppercase">Treasure Trove by Gurasim</span>
      </div>
    );
  }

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
