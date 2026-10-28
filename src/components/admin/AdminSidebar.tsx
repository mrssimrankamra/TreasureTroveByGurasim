"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, ShoppingBag, ShoppingCart, Users, Tag, Megaphone, BarChart3, Settings, LogOut, HelpCircle, X, Home, Layers, Gift, Truck, Archive, Construction } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdmin } from "@/context/AdminContext";

const NAV_ITEMS = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Products", href: "/admin/products", icon: ShoppingBag },
  { name: "Categories", href: "/admin/categories", icon: Layers },
  { name: "Orders", href: "/admin/orders", icon: ShoppingCart },
  { name: "Vault", href: "/admin/vault", icon: Archive },
  { name: "Customers", href: "/admin/customers", icon: Users },
  { name: "Coupons", href: "/admin/coupons", icon: Tag },
  { name: "Free Gifts", href: "/admin/gifts", icon: Gift },
  { name: "Shipping", href: "/admin/shipping", icon: Truck },
  { name: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  { name: "Homepage", href: "/admin/homepage", icon: Home },
  { name: "Maintenance", href: "/admin/maintenance", icon: Construction },
  { name: "Settings", href: "/admin/settings", icon: Settings },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { isMobileMenuOpen, setMobileMenuOpen } = useAdmin();

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch (e) {
      // ignore
    }
    router.push('/admin/login');
  };

  // Hide sidebar on login page
  if (pathname === "/admin/login") return null;

  return (
    <>
      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      
      <aside className={cn(
        "bg-white border-r border-gray-200 flex-shrink-0 flex flex-col h-full z-50 transition-transform md:translate-x-0 md:static md:flex",
        "fixed inset-y-0 left-0 w-64 transform",
        isMobileMenuOpen ? "translate-x-0" : "-translate-x-full hidden md:block"
      )}>
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-200">
          <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2.5 font-serif text-xl font-semibold tracking-wide text-brand-charcoal">
            <Image src="/logo.png" alt="Treasure Trove by Gurasim logo" width={36} height={36} priority />
            Treasure Trove
          </Link>
          <button onClick={() => setMobileMenuOpen(false)} className="md:hidden text-gray-500 hover:text-gray-900">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 py-6 flex flex-col gap-1 overflow-y-auto hide-scrollbar">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
            const Icon = item.icon;
            
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
              className={cn(
                "flex items-center gap-3 px-6 py-2.5 mx-3 rounded-md text-sm font-medium transition-colors",
                isActive 
                  ? "bg-gray-100 text-gray-900" 
                  : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
              )}
            >
              <Icon className={cn("w-5 h-5", isActive ? "text-gray-900" : "text-gray-400")} />
              {item.name}
            </Link>
          );
        })}
      </div>

      <div className="p-4 border-t border-gray-200 flex flex-col gap-2">
        <button className="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-colors w-full">
          <HelpCircle className="w-5 h-5 text-gray-400" />
          Help & Support
        </button>
        <button onClick={handleLogout} className="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors w-full">
          <LogOut className="w-5 h-5 text-gray-400" />
          Logout
        </button>
      </div>
    </aside>
    </>
  );
}
