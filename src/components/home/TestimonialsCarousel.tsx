"use client";

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';

interface TestimonialsCarouselProps {
  images: string[];
}

export function TestimonialsCarousel({ images }: TestimonialsCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (!images || images.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % images.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [images]);

  if (!images || images.length === 0) {
    return null;
  }

  return (
    <section className="w-full bg-[#f1e5c3] text-base-dark py-16 px-4 md:px-8 overflow-hidden">
      <div className="max-w-4xl mx-auto flex flex-col items-center">
        
        <h2 className="text-4xl md:text-5xl font-serif italic text-center mb-12 text-brand-charcoal">
          Happy Customers
        </h2>
        
        <div className="w-full flex flex-col items-center">
          <div className="relative w-full max-w-2xl aspect-[4/5] md:aspect-square overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentIndex}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                transition={{ duration: 0.8, ease: "easeInOut" }}
                className="absolute inset-0"
              >
                <Image
                  src={images[currentIndex]}
                  alt={`Customer testimonial ${currentIndex + 1}`}
                  fill
                  className="object-contain"
                  priority
                />
              </motion.div>
            </AnimatePresence>
          </div>
          
          {/* Dots */}
          {images.length > 1 && (
            <div className="flex justify-center gap-3 mt-8">
              {images.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentIndex(idx)}
                  className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                    idx === currentIndex ? 'bg-base-dark scale-125' : 'bg-base-dark/30 hover:bg-base-dark/50'
                  }`}
                  aria-label={`Go to slide ${idx + 1}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
