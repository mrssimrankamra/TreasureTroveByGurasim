import Link from "next/link";
import Image from "next/image";
import { BRAND } from "@/config/brand";

const InstagramIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>
  </svg>
);

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
  </svg>
);

export function Footer() {
  return (
    <footer className="bg-base-dark text-base-light pt-20 pb-10 border-t border-gold-mid/30">
      <div className="container mx-auto px-6 md:px-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 mb-20">
          
          {/* Logo / Brand */}
          <div className="md:col-span-3">
            <Link prefetch={false} href="/" className="block mb-6">
              <div className="relative h-24 w-24 md:h-28 md:w-28 rounded-md overflow-hidden border border-gold-mid/30">
                <Image
                  src="/logo-tile.png"
                  alt="Treasure Trove by Gurasim logo"
                  fill
                  sizes="112px"
                  className="object-cover"
                />
              </div>
            </Link>
            <p className="font-sans text-base text-base-light/80 mb-8 font-medium">
              Everyday gold, elevated.
            </p>
            <div className="flex gap-5">
              <a href="https://www.instagram.com/treasuretrovebygurasim?igsi=ODduZHlxc2VsZ3o=" target="_blank" rel="noopener noreferrer" className="text-base-light hover:text-gold-highlight transition-colors">
                <InstagramIcon className="w-5 h-5" />
              </a>
              <a href="https://wa.me/919253102639" target="_blank" rel="noopener noreferrer" className="text-base-light hover:text-gold-highlight transition-colors">
                <WhatsAppIcon className="w-5 h-5" />
              </a>
            </div>
          </div>

          {/* 3 Link Columns */}
          <div className="md:col-span-8 md:col-start-5 grid grid-cols-2 md:grid-cols-3 gap-8">
            <div className="flex flex-col gap-5">
              <span className="eyebrow text-gold-mid">Shop</span>
              <Link prefetch={false} href="/shop" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">All Jewelry</Link>
              <Link prefetch={false} href="/shop?category=neckpieces" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">Necklaces</Link>
              <Link prefetch={false} href="/shop?category=earings" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">Earrings</Link>
              <Link prefetch={false} href="/shop?category=rings" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">Rings</Link>
              <Link prefetch={false} href="/shop?category=hair%20accessories" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">Hair Accessories</Link>
            </div>

            <div className="flex flex-col gap-5">
              <span className="eyebrow text-gold-mid">Brand</span>
              <Link prefetch={false} href="/about" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">Our Story</Link>
              <Link prefetch={false} href="/contact" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">Contact</Link>
            </div>

            <div className="flex flex-col gap-5">
              <span className="eyebrow text-gold-mid">Support</span>
              <Link prefetch={false} href="/faq" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">FAQ</Link>
              <Link prefetch={false} href="/refund-policy" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">Return & Refund Policy</Link>
              <Link prefetch={false} href="/care" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">Jewelry Care</Link>
              <Link prefetch={false} href="/terms" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">Terms & Conditions</Link>
              <Link prefetch={false} href="/privacy-policy" className="font-sans text-base hover:text-gold-highlight text-base-light transition-colors">Privacy Policy</Link>
            </div>
          </div>
          
        </div>

        <div className="border-t border-gold-mid/20 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs font-sans text-base-light/60">
          <p>© {new Date().getFullYear()} Treasure Trove by Gurasim. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
