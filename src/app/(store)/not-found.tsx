import Link from 'next/link';
import { Home, ShoppingBag, ArrowRight } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex-1 flex flex-col items-center pt-32 pb-20 px-4 text-center min-h-[70vh]">
      
      {/* 404 Visual - Stacked cleanly instead of absolute positioning */}
      <div className="mb-2 flex flex-col items-center">
        <span className="font-serif text-[8rem] md:text-[10rem] text-brand-gold opacity-30 leading-none select-none">
          404
        </span>
        <h1 className="font-serif text-4xl md:text-5xl text-brand-charcoal -mt-8 md:-mt-10 bg-[var(--color-base-light)] px-4">
          Page Not Found
        </h1>
      </div>
      
      <p className="text-gray-500 max-w-md mx-auto mt-6 mb-12 text-lg leading-relaxed">
        The page you're looking for has vanished into thin air. Perhaps it was moved, or maybe it never existed at all.
      </p>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-4 mb-16 w-full max-w-md justify-center">
        <Link 
          href="/" 
          className="flex-1 btn-primary inline-flex items-center justify-center gap-2"
        >
          <Home className="w-4 h-4" />
          Back to Home
        </Link>
        <Link 
          href="/shop" 
          className="flex-1 inline-flex items-center justify-center gap-2 px-8 py-3 bg-transparent text-brand-charcoal border border-brand-charcoal hover:bg-brand-charcoal hover:text-white transition-colors uppercase tracking-wider text-xs font-medium"
        >
          <ShoppingBag className="w-4 h-4" />
          Browse Shop
        </Link>
      </div>

      {/* Quick Links Section */}
      <div className="max-w-3xl w-full mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <div className="h-px bg-gray-200 flex-1"></div>
          <span className="text-xs uppercase tracking-widest text-gray-400 font-medium">Continue Exploring</span>
          <div className="h-px bg-gray-200 flex-1"></div>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { name: 'Necklaces', href: '/shop?category=necklaces' },
            { name: 'Earrings', href: '/shop?category=earrings' },
            { name: 'Rings', href: '/shop?category=rings' },
            { name: 'Bracelets', href: '/shop?category=bracelets' },
          ].map((link) => (
            <Link 
              key={link.name}
              href={link.href} 
              className="group flex items-center justify-center p-4 sm:p-6 bg-[#fcf9f5] border border-[#e8dfd5] hover:bg-brand-charcoal hover:border-brand-charcoal hover:text-white transition-all duration-300"
            >
              <span className="font-serif text-lg transition-colors">{link.name}</span>
            </Link>
          ))}
        </div>
      </div>

    </div>
  );
}
