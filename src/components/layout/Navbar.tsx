"use client";

import { useState, useEffect } from "react";
import type { NavCategory } from "@/lib/layout-data";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Search, Heart, ShoppingBag, Menu, X, User, ChevronDown } from "lucide-react";
import { BRAND } from "@/config/brand";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { SearchOverlay } from "./SearchOverlay";
import { AnimatePresence, motion } from "framer-motion";

const NAV_LINKS = [
  { name: "Shop", href: "/shop" },
  { name: "Collections", href: "/collections" },
  { name: "Story", href: "/about" },
  { name: "Contact", href: "/contact" },
];

export function Navbar({ categories = [] }: { categories?: NavCategory[] }) {
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [isMobileShopOpen, setIsMobileShopOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const { cartCount, setIsDrawerOpen } = useCart();
  const { wishlistCount } = useWishlist();
  const { user, isAuthenticated, logout } = useAuth();
  const pathname = usePathname();

  const isHomePage = pathname === "/";

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    // Initial check
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isTransparent = isHomePage && !isScrolled;

  // Close the dropdown when moving to another page or pressing Escape
  useEffect(() => { setIsShopOpen(false); }, [pathname]);
  useEffect(() => {
    if (!isShopOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsShopOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isShopOpen]);

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 w-full transition-colors duration-300",
          "bg-base-light text-base-dark shadow-sm py-1 md:py-4"
        )}
      >
        <div className="container mx-auto px-4 md:px-12 flex items-center justify-between gap-2 h-16 md:h-20">

          {/* Left: Hamburger + Logo (desktop) / Brand name (mobile) */}
          <div className="flex items-center gap-2 md:gap-4 min-w-0">
            <button
              className="md:hidden p-2 -ml-2 shrink-0"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-6 h-6" />
            </button>

            {/* Mobile: logo + brand name (name is hidden on very narrow phones to avoid crowding) */}
            <Link prefetch={false} href="/" className="md:hidden min-w-0 flex items-center gap-2" aria-label="Treasure Trove by Gurasim — home">
              <div className="relative h-11 w-11 shrink-0">
                <Image
                  src="/logo.png"
                  alt="Treasure Trove by Gurasim logo"
                  fill
                  priority
                  sizes="44px"
                  className="object-contain"
                />
              </div>
              <span className="hidden min-[360px]:block min-w-0 leading-none">
                <span className="block font-serif font-semibold uppercase tracking-[0.06em] min-[375px]:tracking-[0.08em] min-[400px]:tracking-[0.12em] text-base-dark whitespace-nowrap text-[10px] min-[375px]:text-[10.5px] min-[400px]:text-[12px]">
                  Treasure Trove
                </span>
                <span className="mt-1 flex items-baseline gap-1 whitespace-nowrap">
                  <span className="font-serif italic text-[10px] text-text-light-muted">by</span>
                  {/* "Gurasim" is the highlighted part of the brand name, in calligraphy */}
                  <span className="font-script text-[22px] min-[400px]:text-[24px] leading-[1.15] text-[#A67C1E]">
                    Gurasim
                  </span>
                </span>
              </span>
            </Link>

            <Link prefetch={false}
              href="/"
              className="hidden md:block"
            >
              <div className="relative h-12 w-12 md:h-16 md:w-16">
                <Image
                  src="/logo.png"
                  alt="Treasure Trove by Gurasim logo"
                  fill
                  priority
                  sizes="64px"
                  className="object-contain object-left"
                />
              </div>
            </Link>
          </div>

          {/* Center: Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-8 lg:gap-12 absolute left-1/2 -translate-x-1/2">
            {NAV_LINKS.map((link) =>
              link.href === "/shop" && categories.length > 0 ? (
                <div
                  key={link.name}
                  className="relative"
                  onMouseEnter={() => setIsShopOpen(true)}
                  onMouseLeave={() => setIsShopOpen(false)}
                  onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsShopOpen(false); }}
                >
                  <Link prefetch={false}
                    href={link.href}
                    className="font-sans text-base tracking-wide transition-opacity hover:opacity-70 inline-flex items-center gap-1"
                    aria-haspopup="true"
                    aria-expanded={isShopOpen}
                    onFocus={() => setIsShopOpen(true)}
                  >
                    {link.name}
                    <ChevronDown className={cn("w-4 h-4 transition-transform", isShopOpen && "rotate-180")} />
                  </Link>
                  {isShopOpen && (
                    // pt-4 keeps the pointer inside the hover area while moving down to the panel
                    <div className="absolute left-1/2 -translate-x-1/2 top-full pt-4 z-50">
                      <div className="bg-base-light text-base-dark rounded-lg shadow-xl border border-base-dark/10 p-6 w-max max-w-[860px] max-h-[70vh] overflow-y-auto">
                        <div className="grid gap-x-10 gap-y-6 grid-cols-2 lg:grid-cols-3 min-w-[420px] lg:min-w-[660px]">
                          {categories.map((cat) => (
                            <div key={cat.id}>
                              <Link prefetch={false}
                                href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                                className="block font-serif text-base font-semibold hover:text-[#A67C1E] transition-colors"
                              >
                                {cat.name}
                              </Link>
                              {cat.subcategories.length > 0 && (
                                <ul className="mt-2 space-y-1.5">
                                  {cat.subcategories.map((sub) => (
                                    <li key={sub.id}>
                                      <Link prefetch={false}
                                        href={`/shop?category=${encodeURIComponent(cat.slug)}&sub=${encodeURIComponent(sub.slug)}`}
                                        className="text-sm text-text-light-muted hover:text-base-dark transition-colors"
                                      >
                                        {sub.name}
                                      </Link>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="mt-5 pt-4 border-t border-base-dark/10">
                          <Link prefetch={false} href="/shop" className="text-sm font-medium hover:text-[#A67C1E] transition-colors">
                            View all products &rarr;
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link prefetch={false}
                  key={link.name}
                  href={link.href}
                  className="font-sans text-base tracking-wide transition-opacity hover:opacity-70"
                >
                  {link.name}
                </Link>
              )
            )}
          </nav>

          {/* Right: Icons */}
          <div className="flex items-center gap-3 min-[360px]:gap-3.5 md:gap-5 shrink-0">
            <button
              onClick={() => setIsSearchOpen(true)}
              className="transition-opacity hover:opacity-70"
              aria-label="Search"
            >
              <Search className="w-5 h-5" />
            </button>
            <Link prefetch={false}
              href={isAuthenticated ? "/account" : "/login"}
              className="flex relative transition-opacity hover:opacity-70"
              aria-label={isAuthenticated ? "My account" : "Log in"}
            >
              {isAuthenticated && user ? (
                <span className="w-5 h-5 rounded-full bg-gold-mid text-white text-[10px] font-bold flex items-center justify-center font-sans">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              ) : (
                <User className="w-5 h-5" />
              )}
            </Link>
            <Link prefetch={false}
              href="/wishlist"
              className="flex relative transition-opacity hover:opacity-70"
              aria-label="Wishlist"
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute -top-2 -right-2 bg-[#2d2d2d] text-white text-[10px] leading-none min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full font-bold font-sans ring-2 ring-[#EDE0D4]">
                  {wishlistCount}
                </span>
              )}
            </Link>
            <button
              onClick={() => setIsDrawerOpen(true)}
              className="relative transition-opacity hover:opacity-70"
              aria-label="Open cart"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2 bg-[#2d2d2d] text-white text-[10px] leading-none min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full font-bold font-sans ring-2 ring-[#EDE0D4]">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 z-50 md:hidden"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.3 }}
              className="fixed inset-y-0 left-0 w-[85%] max-w-sm bg-base-light text-base-dark z-50 md:hidden flex flex-col px-7 py-6 shadow-2xl overflow-y-auto"
            >
              <div className="flex justify-between items-start mb-8">
                <Link prefetch={false} href="/" onClick={() => setIsMobileMenuOpen(false)} className="block">
                  <div className="relative h-14 w-14 mb-3">
                    <Image
                      src="/logo.png"
                      alt="Treasure Trove by Gurasim logo"
                      fill
                      className="object-contain object-left"
                    />
                  </div>
                  <span className="block font-serif text-xl font-semibold uppercase tracking-[0.14em] leading-none">
                    Treasure Trove
                  </span>
                  <span className="mt-1 flex items-baseline gap-1.5">
                    <span className="font-serif italic text-sm text-text-light-muted">by</span>
                    <span className="font-script text-[34px] leading-[1.15] text-[#A67C1E]">Gurasim</span>
                  </span>
                </Link>
                <button onClick={() => setIsMobileMenuOpen(false)} aria-label="Close menu" className="p-1 -mr-1">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex flex-col divide-y divide-base-dark/10 border-y border-base-dark/10">
                {NAV_LINKS.map((link) =>
                  link.href === "/shop" && categories.length > 0 ? (
                    <div key={link.name}>
                      <div className="flex items-center justify-between">
                        <Link prefetch={false}
                          href={link.href}
                          className="font-sans text-lg tracking-wide py-4 flex-1"
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          {link.name}
                        </Link>
                        <button
                          type="button"
                          className="p-3 -mr-3"
                          aria-label={isMobileShopOpen ? "Hide categories" : "Show categories"}
                          aria-expanded={isMobileShopOpen}
                          onClick={() => setIsMobileShopOpen((v) => !v)}
                        >
                          <ChevronDown className={cn("w-5 h-5 transition-transform", isMobileShopOpen && "rotate-180")} />
                        </button>
                      </div>
                      {isMobileShopOpen && (
                        <div className="pb-4 pl-3 flex flex-col gap-3">
                          {categories.map((cat) => (
                            <div key={cat.id}>
                              <Link prefetch={false}
                                href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                                className="font-sans font-medium py-1 block"
                                onClick={() => setIsMobileMenuOpen(false)}
                              >
                                {cat.name}
                              </Link>
                              {cat.subcategories.length > 0 && (
                                <div className="ml-3 border-l border-base-dark/10 pl-3 flex flex-col">
                                  {cat.subcategories.map((sub) => (
                                    <Link prefetch={false}
                                      key={sub.id}
                                      href={`/shop?category=${encodeURIComponent(cat.slug)}&sub=${encodeURIComponent(sub.slug)}`}
                                      className="text-sm text-text-light-muted py-1.5"
                                      onClick={() => setIsMobileMenuOpen(false)}
                                    >
                                      {sub.name}
                                    </Link>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <Link prefetch={false}
                      key={link.name}
                      href={link.href}
                      className="font-sans text-lg tracking-wide py-4"
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      {link.name}
                    </Link>
                  )
                )}
                <Link prefetch={false}
                  href={isAuthenticated ? "/account" : "/login"}
                  className="font-sans text-lg tracking-wide py-4"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {isAuthenticated ? "My Account" : "Log In / Sign Up"}
                </Link>
                <Link prefetch={false}
                  href="/wishlist"
                  className="font-sans text-lg tracking-wide py-4"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ""}
                </Link>
                {isAuthenticated && (
                  <button
                    type="button"
                    className="font-sans text-lg tracking-wide py-4 text-left text-red-600"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      logout();
                    }}
                  >
                    Log Out
                  </button>
                )}
              </div>

              <div className="mt-auto pt-8 flex flex-col gap-3 text-sm text-text-light-muted">
                <Link prefetch={false} href="/faq" onClick={() => setIsMobileMenuOpen(false)}>FAQ</Link>
                <Link prefetch={false} href="/refund-policy" onClick={() => setIsMobileMenuOpen(false)}>Return & Refund Policy</Link>
                <Link prefetch={false} href="/terms" onClick={() => setIsMobileMenuOpen(false)}>Terms & Conditions</Link>
                <Link prefetch={false} href="/privacy-policy" onClick={() => setIsMobileMenuOpen(false)}>Privacy Policy</Link>
                <a href={`tel:${BRAND.contact.phone.replace(/\s/g, "")}`} className="mt-2 font-medium text-base-dark">
                  {BRAND.contact.phone}
                </a>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <SearchOverlay isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
}
