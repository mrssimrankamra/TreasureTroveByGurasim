"use client";

import { useState, useEffect } from "react";
import { Plus, Tag, Loader2, X, Trash2 } from "lucide-react";
import { StatusBadge } from "@/components/admin/StatusBadge";

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    code: "",
    discount: "",
    type: "PERCENTAGE",
    appliesOn: "CART_VALUE",
    usageLimit: "",
  });

  const [promoFirstOrder, setPromoFirstOrder] = useState("10");
  const [promoFreeShipping, setPromoFreeShipping] = useState("1499");
  const [savingPromo, setSavingPromo] = useState(false);

  const fetchData = async () => {
    try {
      const [couponsRes, settingsRes] = await Promise.all([
        fetch('/api/admin/coupons'),
        fetch('/api/admin/settings')
      ]);
      
      const couponsData = await couponsRes.json();
      if (couponsData.coupons) setCoupons(couponsData.coupons);

      const settingsData = await settingsRes.json();
      const s = settingsData.settings || {};
      if (s.promo_first_order_discount) setPromoFirstOrder(s.promo_first_order_discount);
      if (s.promo_free_shipping_threshold) setPromoFreeShipping(s.promo_free_shipping_threshold);
    } catch (error) {
      console.error("Failed to load data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSavePromo = async () => {
    setSavingPromo(true);
    try {
      await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings: {
            promo_first_order_discount: promoFirstOrder,
            promo_free_shipping_threshold: promoFreeShipping,
          }
        })
      });
      alert('Promo settings saved');
    } catch (error) {
      alert('Failed to save promo settings');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code || !formData.discount) return;
    
    await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: formData.code.toUpperCase(),
        discount: Number(formData.discount),
        type: formData.type,
        appliesOn: formData.appliesOn,
        usageLimit: formData.usageLimit ? Number(formData.usageLimit) : null
      })
    });
    
    setIsModalOpen(false);
    setFormData({ code: "", discount: "", type: "PERCENTAGE", appliesOn: "CART_VALUE", usageLimit: "" });
    fetchData();
  };

  const handleDeleteCoupon = async (id: string, code: string) => {
    if (!confirm(`Delete coupon ${code}? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/admin/coupons/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      setCoupons(prev => prev.filter(c => c.id !== id));
    } catch {
      alert('Failed to delete coupon');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-gray-900" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Coupons</h1>
          <p className="text-gray-500 mt-1">Manage discount codes and promotions.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-gray-900 text-white hover:bg-gray-800 transition-colors rounded-md text-sm font-medium px-4 py-2 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Create Coupon
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-1">Promo Banner Settings</h2>
        <p className="text-sm text-gray-500 mb-4">Settings for the rotating announcement bar above the navigation.</p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">First Order Discount (%)</label>
            <input 
              type="number"
              value={promoFirstOrder} 
              onChange={e => setPromoFirstOrder(e.target.value)} 
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" 
            />
            <p className="text-[10px] text-gray-400 mt-1">This discount will automatically be applied at checkout for a user's first order.</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Free Shipping Threshold (₹)</label>
            <input 
              type="number"
              value={promoFreeShipping} 
              onChange={e => setPromoFreeShipping(e.target.value)} 
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" 
            />
            <p className="text-[10px] text-gray-400 mt-1">Orders above this value get free shipping.</p>
          </div>
        </div>
        
        <div className="mt-4 flex justify-end">
          <button 
            onClick={handleSavePromo}
            disabled={savingPromo}
            className="bg-gray-900 text-white hover:bg-gray-800 transition-colors rounded-md text-sm font-medium px-4 py-2 flex items-center gap-2"
          >
            {savingPromo ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Save Promo Settings
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 font-medium">Code</th>
                <th className="px-6 py-4 font-medium">Discount</th>
                <th className="px-6 py-4 font-medium">Usage</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium">Expiry</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {coupons.map((coupon) => (
                <tr key={coupon.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 font-mono font-medium text-brand-charcoal bg-gray-100 px-2 py-1 rounded w-fit">
                      <Tag className="w-3 h-3" />
                      {coupon.code}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {coupon.discountType === "Percentage" ? `${coupon.discountValue}% OFF` : `₹${coupon.discountValue} OFF`}
                  </td>
                  <td className="px-6 py-4">
                    {coupon.usageCount} / {coupon.usageLimit}
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={coupon.status} />
                  </td>
                  <td className="px-6 py-4 text-gray-500">
                    {coupon.expiryDate === 'Never' ? 'Never' : new Date(coupon.expiryDate).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => handleDeleteCoupon(coupon.id, coupon.code)}
                      className="text-gray-400 hover:text-red-600 transition-colors"
                      aria-label={`Delete coupon ${coupon.code}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">Create New Coupon</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-900">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateCoupon} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Coupon Code</label>
                <input 
                  type="text" 
                  required
                  value={formData.code}
                  onChange={(e) => setFormData({...formData, code: e.target.value})}
                  className="w-full border border-gray-300 rounded-md p-2 focus:ring-brand-charcoal focus:border-brand-charcoal uppercase" 
                  placeholder="e.g. SUMMER20" 
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Discount Type</label>
                  <select 
                    value={formData.type}
                    onChange={(e) => setFormData({...formData, type: e.target.value})}
                    className="w-full border border-gray-300 rounded-md p-2 focus:ring-brand-charcoal focus:border-brand-charcoal"
                  >
                    <option value="PERCENTAGE">Percentage</option>
                    <option value="FLAT">Flat Amount</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount/Percent</label>
                  <input 
                    type="number" 
                    required
                    min="1"
                    value={formData.discount}
                    onChange={(e) => setFormData({...formData, discount: e.target.value})}
                    className="w-full border border-gray-300 rounded-md p-2 focus:ring-brand-charcoal focus:border-brand-charcoal" 
                    placeholder={formData.type === 'PERCENTAGE' ? "20" : "500"} 
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Usage Limit (Optional)</label>
                <input 
                  type="number" 
                  min="1"
                  value={formData.usageLimit}
                  onChange={(e) => setFormData({...formData, usageLimit: e.target.value})}
                  className="w-full border border-gray-300 rounded-md p-2 focus:ring-brand-charcoal focus:border-brand-charcoal" 
                  placeholder="e.g. 100" 
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Discount Applies On</label>
                <select 
                  value={formData.appliesOn}
                  onChange={(e) => setFormData({...formData, appliesOn: e.target.value})}
                  className="w-full border border-gray-300 rounded-md p-2 focus:ring-brand-charcoal focus:border-brand-charcoal"
                >
                  <option value="CART_VALUE">Cart Value (after product discounts)</option>
                  <option value="MRP">MRP (original price)</option>
                </select>
                <p className="text-xs text-gray-400 mt-1">Choose whether the coupon discount is calculated on the discounted cart total or the original MRP.</p>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-4 py-2 bg-gray-900 text-white rounded-md text-sm font-medium hover:bg-gray-800"
                >
                  Save Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
