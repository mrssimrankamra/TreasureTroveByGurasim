"use client";

import { GiftProgress, type GiftOfferView } from "@/components/ui/GiftProgress";
import { PriceTag } from "@/components/ui/PriceTag";
import { useState, useEffect } from "react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Loader2, Tag, X, CheckCircle2, Minus, Plus, Trash2, ShieldCheck, Truck, Gift, Archive } from "lucide-react";
import { PriceBreakdown } from "@/components/ui/PriceBreakdown";
import { CheckoutSuggestions } from "@/components/product/CheckoutSuggestions";
import { calculateShipping, DEFAULT_SHIPPING_RATES, type ShippingRates, MIN_ORDER_VALUE, minOrderMessage } from "@/data/policies";
import { INDIAN_STATES_AND_UTS } from "@/data/states";
import { couponLabelFor } from "@/lib/pricing";

export default function CheckoutPage() {
  const { items, subtotal, clearCart, updateQuantity, removeFromCart } = useCart();
  const { user, isAuthenticated, setSessionUser, refreshSession } = useAuth();
  const router = useRouter();

  const STATES = [...INDIAN_STATES_AND_UTS, "Other"];
  // Shipping charge of each state, set by the admin
  const [shippingRates, setShippingRates] = useState<ShippingRates>(DEFAULT_SHIPPING_RATES);
  useEffect(() => {
    fetch("/api/shipping-rates")
      .then((r) => r.json())
      .then((data) => { if (data?.rates) setShippingRates(data.rates); })
      .catch(() => {});
  }, []);

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    paymentMethod: "online",
  });

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    freeShipping?: boolean;
    label?: string;
    enablesCod?: boolean;
    /** applied by itself (the offer is marked "apply automatically"), not typed in */
    auto?: boolean;
  } | null>(null);
  // Automatic offers: what to add to unlock the ones the cart doesn't qualify for yet, and the ones the customer removed
  const [autoHints, setAutoHints] = useState<string[]>([]);
  const [dismissedAuto, setDismissedAuto] = useState<string[]>([]);
  // Online payment, or cash on delivery (only offered when the coupon entered allows it)
  const [payMethod, setPayMethod] = useState<"online" | "cod">("online");
  const [couponLoading, setCouponLoading] = useState(false);

  // Checking out without signing in first: the customer verifies their email with a 6-digit code right here
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [emailVerifiedHere, setEmailVerifiedHere] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);
  const [giftOffers, setGiftOffers] = useState<GiftOfferView[]>([]);
  // which gift the customer picked, for offers that let them choose: { offerId: giftId }
  const [giftChoices, setGiftChoices] = useState<Record<string, string>>({});
  const [couponError, setCouponError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [needsVerify, setNeedsVerify] = useState(false);
  // "ship": delivered to an address now. "vault": pay now, the items wait in the customer's vault and ship later
  // (no address needed; delivery is paid when they ask for it from My Vault)
  const [mode, setMode] = useState<"ship" | "vault">("ship");
  const isVault = mode === "vault";
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "vault") setMode("vault");
  }, []);
  const chooseMode = (m: "ship" | "vault") => {
    setMode(m);
    setSubmitError("");
    window.history.replaceState(null, "", m === "vault" ? "/checkout?mode=vault" : "/checkout");
  };
  const [firstOrderDiscount, setFirstOrderDiscount] = useState<{
    percentage: number;
    discountAmount: number;
  } | null>(null);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(1499);
  const [freeShippingEnabled, setFreeShippingEnabled] = useState(true);

  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | 'new'>('new');

  // Pre-fill contact info and addresses
  useEffect(() => {
    if (isAuthenticated && user) {
      setFormData(prev => ({
        ...prev,
        firstName: prev.firstName || user.name?.split(" ")[0] || "",
        lastName: prev.lastName || user.name?.split(" ").slice(1).join(" ") || "",
        email: user.email || prev.email || "", // the verified account email
        phone: prev.phone || user.phone || "",
      }));

      fetch('/api/account/addresses')
        .then(res => res.json())
        .then((data) => {
          const addresses = data.addresses || [];
          setSavedAddresses(addresses);
          if (addresses.length > 0) {
            const defaultAddr = addresses.find((a: any) => a.isDefault) || addresses[0];
            setSelectedAddressId(defaultAddr.id);
            setFormData(prev => ({
              ...prev,
              address: defaultAddr.address || "",
              city: defaultAddr.city || "",
              state: defaultAddr.state || "",
              pincode: defaultAddr.pincode || "",
              phone: defaultAddr.phone || prev.phone,
            }));
          }
        })
        .catch(err => console.error('Failed to load addresses:', err));
    }
  }, [isAuthenticated, user]);

  // Auto-apply first-order discount and load free shipping threshold
  useEffect(() => {
    const loadPromoSettings = async () => {
      try {
        const res = await fetch('/api/promo-messages');
        const data = await res.json();

        if (data.freeShippingThreshold !== undefined) {
          setFreeShippingThreshold(data.freeShippingThreshold);
        }
        if (typeof data.freeShippingEnabled === "boolean") setFreeShippingEnabled(data.freeShippingEnabled);

        if (data.firstOrderDiscount > 0) {
          // Check if user is eligible (first order)
          if (isAuthenticated) {
            const orderRes = await fetch('/api/account/orders');
            const orderData = await orderRes.json();
            // Same rule as the server: cancelled / unpaid-and-expired orders don't use up the first-order discount
            const usedOrders = (orderData.orders || []).filter((o: any) => o.status !== 'CANCELLED');
            if (orderRes.ok && usedOrders.length === 0) {
              const discountValue = Math.round((subtotal * data.firstOrderDiscount) / 100);
              setFirstOrderDiscount({
                percentage: data.firstOrderDiscount,
                discountAmount: discountValue
              });
            }
          } else {
            // Show it if they are guest, they might get it upon login
            const discountValue = Math.round((subtotal * data.firstOrderDiscount) / 100);
            setFirstOrderDiscount({
              percentage: data.firstOrderDiscount,
              discountAmount: discountValue
            });
          }
        }
      } catch (err) {
        console.error('Failed to load promo settings:', err);
      }
    };
    loadPromoSettings();
  }, [isAuthenticated, subtotal]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    // A different email needs its own code
    if (e.target.name === "email" && otpSent) {
      setOtpSent(false);
      setOtpCode("");
      setOtpError("");
    }
  };

  // Count down before the "Resend code" link becomes available
  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  const fullName = `${formData.firstName} ${formData.lastName}`.trim();

  const sendEmailCode = async () => {
    setOtpError("");
    if (!formData.firstName.trim()) {
      setOtpError("Please enter your first name first.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(formData.email.trim())) {
      setOtpError("Please enter a valid email address.");
      return;
    }
    setOtpBusy(true);
    try {
      const res = await fetch("/api/auth/checkout/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email.trim(), name: fullName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setOtpError(data.error || "We couldn't send the code. Please try again.");
        return;
      }
      setOtpSent(true);
      setOtpCode("");
      setOtpCooldown(30);
    } catch {
      setOtpError("Network error. Please check your connection and try again.");
    } finally {
      setOtpBusy(false);
    }
  };

  const verifyEmailCode = async () => {
    setOtpError("");
    if (!/^\d{6}$/.test(otpCode)) {
      setOtpError("Enter the 6-digit code from your email.");
      return;
    }
    setOtpBusy(true);
    try {
      const res = await fetch("/api/auth/checkout/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email.trim(), otp: otpCode, name: fullName, phone: formData.phone.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setOtpError(data.error || "That code didn't work. Please try again.");
        return;
      }
      setEmailVerifiedHere(true);
      setAccountCreated(!!data.isNewAccount);
      setOtpSent(false);
      setOtpCode("");
      setSessionUser(data.user); // the customer is now signed in, so the order can be placed
    } catch {
      setOtpError("Network error. Please check your connection and try again.");
    } finally {
      setOtpBusy(false);
    }
  };

  // The page can say "signed in" while the server no longer knows the customer (the login cookie expired or was dropped,
  // which can happen in in-app browsers). Ask the server; when it really has no one, switch the page to the email check so the
  // customer can verify again, instead of failing with a message they can't act on.
  const SESSION_ERRORS = ["Please log in to use this coupon", "Please sign in or verify your email to place an order"];
  const handleLostSession = async (): Promise<boolean> => {
    if (!isAuthenticated) return false;
    const stillSignedIn = await refreshSession();
    if (stillSignedIn) return false;
    setCouponError("");
    setSubmitError("Your sign-in has expired. Please verify your email again below, then continue.");
    promptVerifyEmail();
    return true;
  };

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;

    setCouponLoading(true);
    setCouponError("");

    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponCode,
          kind: isVault ? "VAULT" : "STANDARD",
          items: items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
        }),
      });

      const data = await res.json();

      if (data.valid) {
        setAppliedCoupon({
          code: couponCode.toUpperCase(),
          discountAmount: data.discountAmount,
          freeShipping: !!data.freeShipping,
          label: data.coupon ? couponLabelFor(data.coupon) : undefined,
          enablesCod: !!data.enablesCod,
        });
        setCouponError("");
      } else if (SESSION_ERRORS.includes(data.error) && (await handleLostSession())) {
        setAppliedCoupon(null);
      } else if (SESSION_ERRORS.includes(data.error) && isAuthenticated) {
        // the server still lists the customer as signed in but refused: a fresh sign-in fixes it
        setCouponError("We couldn't confirm your sign-in for this coupon. Please log out, sign in again and retry.");
        setAppliedCoupon(null);
      } else {
        setCouponError(data.error || "Invalid coupon");
        setAppliedCoupon(null);
      }
    } catch (error) {
      setCouponError("Failed to validate coupon");
    } finally {
      setCouponLoading(false);
    }
  };

  // Free-gift offers: the server gives the gift when the order is placed; this only shows it
  useEffect(() => {
    fetch("/api/gifts")
      .then((res) => res.json())
      .then((data) => setGiftOffers(Array.isArray(data.offers) ? data.offers : []))
      .catch(() => {});
  }, []);

  // Quantities can be changed on this page, and coupon minimums depend on the cart, so re-check an
  // applied coupon whenever the items change
  const itemsKey = items.map((i) => `${i.product.id}:${i.variantId || ""}:${i.quantity}`).join("|") + `|${mode}`;
  useEffect(() => {
    if (!appliedCoupon) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/coupons/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: appliedCoupon.code,
            kind: isVault ? "VAULT" : "STANDARD",
            items: items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (data.valid) {
          setAppliedCoupon((prev) => (prev ? { ...prev, discountAmount: data.discountAmount, freeShipping: !!data.freeShipping, enablesCod: !!data.enablesCod } : prev));
        } else {
          setAppliedCoupon(null);
          setCouponCode("");
          // an automatic offer that stops applying just disappears (the hint below says what unlocks it)
          setCouponError(appliedCoupon.auto ? "" : data.error || "The coupon no longer applies to your cart");
        }
      } catch {
        // keep the coupon; the server checks it again when the order is placed
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  // Offers marked "apply automatically": use the best one this cart qualifies for, and say what would unlock the others.
  // A code the customer typed always wins.
  useEffect(() => {
    if (appliedCoupon && !appliedCoupon.auto) {
      setAutoHints([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/coupons/auto", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: isVault ? "VAULT" : "STANDARD",
            items: items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        setAutoHints(Array.isArray(data.hints) ? data.hints : []);
        const a = data.applied;
        if (a && !dismissedAuto.includes(a.code)) {
          setAppliedCoupon((prev) =>
            prev && prev.code === a.code && prev.discountAmount === a.discountAmount && !!prev.freeShipping === !!a.freeShipping
              ? prev
              : { code: a.code, discountAmount: a.discountAmount, freeShipping: !!a.freeShipping, label: a.label, enablesCod: false, auto: true }
          );
        } else {
          setAppliedCoupon((prev) => (prev && prev.auto ? null : prev));
        }
      } catch {
        // keep things as they are; the server checks the coupon again when the order is placed
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey, isAuthenticated, appliedCoupon?.code, appliedCoupon?.auto, dismissedAuto]);

  const codAllowed = !!appliedCoupon?.enablesCod && !isVault;
  useEffect(() => {
    setPayMethod(codAllowed ? "cod" : "online");
  }, [codAllowed]);

  const removeCoupon = () => {
    if (appliedCoupon?.auto) setDismissedAuto((d) => [...d, appliedCoupon.code]);
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponError("");
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Save new address to the user's profile if they entered one at checkout
  const saveNewAddress = async () => {
    if (selectedAddressId !== 'new') return;
    if (!formData.address || !formData.city || !formData.state || !formData.pincode) return;

    try {
      await fetch('/api/account/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${formData.firstName} ${formData.lastName}`,
          phone: formData.phone,
          address: formData.address,
          city: formData.city,
          state: formData.state,
          pincode: formData.pincode,
          isDefault: savedAddresses.length === 0,
        }),
      });
    } catch (err) {
      console.error('Failed to save address:', err);
    }
  };

  // Guest pressed "Place order" before verifying: take them to the email box and say what to do.
  const promptVerifyEmail = () => {
    setNeedsVerify(true);
    const el = document.getElementById("checkout-email") as HTMLInputElement | null;
    if (el) {
      // leave room for the sticky header, and put the email box (with its message) in the upper part of the screen
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 160, behavior: "smooth" });
      window.setTimeout(() => el.focus({ preventScroll: true }), 500);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    if (belowMinimum) {
      setSubmitError(minOrderMessage(subtotal));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (!isAuthenticated) {
      promptVerifyEmail();
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");

    try {
      // Save new address for future use (a vault purchase has no address)
      if (!isVault) await saveNewAddress();

      // First validate cart stock/prices
      const validateRes = await fetch("/api/cart/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({
            productId: item.product.id,
            name: item.product.name,
            price: item.product.price,
            quantity: item.quantity,
          })),
        }),
      });

      const validateData = await validateRes.json();

      if (!validateData.valid) {
        setSubmitError(
          validateData.issues?.map((i: any) => i.message).join(". ") ||
          "Cart validation failed"
        );
        setIsSubmitting(false);
        return;
      }

      // Create order in DB (status: PENDING)
      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({
            productId: item.product.id,
            variantId: item.variantId || null,
            variantName: item.variantName || null,
            name: item.product.name,
            price: item.product.price,
            quantity: item.quantity,
            image: item.product.images[0],
          })),
          kind: isVault ? "VAULT" : "STANDARD",
          shippingAddress: {
            firstName: formData.firstName,
            lastName: formData.lastName,
            name: `${formData.firstName} ${formData.lastName}`,
            email: formData.email,
            phone: formData.phone,
            ...(isVault ? {} : { address: formData.address, city: formData.city, state: formData.state, pincode: formData.pincode }),
          },
          paymentMethod: codAllowed && payMethod === "cod" ? "cod" : "online",
          couponCode: appliedCoupon?.code || null,
          giftChoices,
        }),
      });

      const orderData = await orderRes.json();

      if (!orderData.success) {
        if (SESSION_ERRORS.includes(orderData.error) && (await handleLostSession())) {
          setIsSubmitting(false);
          return;
        }
        setSubmitError(orderData.error || "Failed to place order");
        setIsSubmitting(false);
        return;
      }

      // --- Cash on delivery: the order is already confirmed, nothing to pay now ---
      if (codAllowed && payMethod === "cod") {
        clearCart();
        router.push(`/order-success?order=${orderData.order.orderNumber}`);
        return;
      }

      // --- Online Payment (Razorpay) Flow ---
      // The items are now held for this customer; give them back if the customer doesn't pay
      const releaseHold = () => {
        fetch("/api/payments/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: orderData.order.id }),
        }).catch(() => {});
      };

      const isScriptLoaded = await loadRazorpayScript();
      if (!isScriptLoaded) {
        releaseHold();
        setSubmitError("Failed to load payment gateway. Please check your connection.");
        setIsSubmitting(false);
        return;
      }

      // Create Razorpay order
      const rpOrderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: orderData.order.id }),
      });

      const rpOrderData = await rpOrderRes.json();

      if (!rpOrderData.success) {
        releaseHold();
        setSubmitError(rpOrderData.error || "Failed to initialize payment");
        setIsSubmitting(false);
        return;
      }

      const options = {
        key: rpOrderData.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
        amount: rpOrderData.amount,
        currency: rpOrderData.currency,
        name: "Treasure Trove",
        description: `Order #${rpOrderData.orderNumber}`,
        order_id: rpOrderData.razorpayOrderId,
        handler: async function (response: any) {
          try {
            setIsVerifying(true);
            setSubmitError("");
            // Verify payment
            const verifyRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                orderId: orderData.order.id,
              }),
            });

            const verifyData = await verifyRes.json();

            if (verifyData.success) {
              clearCart();
              router.push(`/order-success?order=${rpOrderData.orderNumber}`);
            } else {
              setSubmitError(verifyData.error || "Payment verification failed. If money was deducted, it will be refunded.");
              setIsVerifying(false);
              setIsSubmitting(false);
            }
          } catch (err) {
            setSubmitError("Payment verification failed. Please check your order history.");
            setIsVerifying(false);
            setIsSubmitting(false);
          }
        },
        prefill: {
          name: `${formData.firstName} ${formData.lastName}`,
          email: formData.email,
          contact: formData.phone,
        },
        theme: {
          color: "#2b2b2b",
        },
        modal: {
          ondismiss: function() {
            releaseHold();
            setSubmitError("Payment cancelled. Your items were released — you can place the order again.");
            setIsSubmitting(false);
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', function (response: any) {
        setSubmitError(`Payment failed: ${response.error.description}`);
        setIsSubmitting(false);
      });
      rzp.open();

    } catch (error) {
      console.error("Checkout error:", error);
      setSubmitError("Something went wrong. Please try again.");
      setIsSubmitting(false);
    }
  };

  const [isVerifying, setIsVerifying] = useState(false);
  const couponDiscount = appliedCoupon?.discountAmount || 0;
  const firstDiscount = firstOrderDiscount?.discountAmount || 0;
  const discount = couponDiscount + firstDiscount;
  const shipping = isVault || appliedCoupon?.freeShipping ? 0 : calculateShipping({ state: formData.state, city: formData.city, subtotal, freeShippingThreshold: freeShippingEnabled ? freeShippingThreshold : null, rates: shippingRates });
  const total = Math.max(0, subtotal - discount + shipping);
  // Orders below the minimum value can't be placed or paid for
  // The minimum is for orders that are shipped. Adding to the vault can be any amount (the minimum applies when delivering).
  const belowMinimum = !isVault && subtotal < MIN_ORDER_VALUE;

  // Protect checkout route if cart is empty
  if (items.length === 0) {
    return (
      <div className="container mx-auto px-4 py-24 text-center">
        <h1 className="font-serif text-3xl mb-4">Your bag is empty</h1>
        <p className="text-gray-500 mb-8">You need items in your bag to proceed to checkout.</p>
        <button onClick={() => router.push("/shop")} className="bg-[#2d2d2d] text-white px-8 py-3 text-sm font-semibold tracking-[0.15em] uppercase hover:bg-[#1a1a1a] transition-colors">Return to Shop</button>
      </div>
    );
  }

  const inputClass = "w-full p-3 border border-gray-300 text-sm focus:outline-none focus:border-[#2d2d2d] bg-white transition-colors";

  return (
    <div className="container mx-auto px-4 md:px-8 pt-8 pb-16">
      <Breadcrumb items={[{ label: "Cart", href: "/cart" }, { label: "Checkout" }]} />

      <h1 className="font-serif text-3xl md:text-4xl font-medium mb-8">Checkout</h1>

      {belowMinimum && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 p-4 mb-6 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3" role="alert">
          <p>
            <strong>Minimum order value is ₹{MIN_ORDER_VALUE.toLocaleString("en-IN")}.</strong> Your order is ₹{subtotal.toLocaleString("en-IN")}.
            Add ₹{(MIN_ORDER_VALUE - subtotal).toLocaleString("en-IN")} more to place your order.
          </p>
          <a href="/shop" className="underline font-medium whitespace-nowrap">Continue shopping</a>
        </div>
      )}

      {submitError && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 mb-6 text-sm">
          <p className="font-medium">⚠ {submitError}</p>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-10 lg:gap-16">
        {/* ============ LEFT COLUMN: Order Summary + Form ============ */}
        <div className="flex-1 min-w-0">

          {/* SHIP NOW, or PAY NOW AND KEEP IN THE VAULT */}
          <section className="mb-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="How would you like your order?">
              <button
                type="button"
                role="radio"
                aria-checked={!isVault}
                onClick={() => chooseMode("ship")}
                className={`text-left p-4 border transition-all ${!isVault ? "border-[#2d2d2d] bg-[#f5f0eb]/50" : "border-gray-200 hover:border-gray-400"}`}
              >
                <span className="flex items-center gap-2 font-medium text-sm"><Truck className="w-4 h-4" /> Ship to me</span>
                <span className="block text-xs text-gray-500 mt-1">Delivered to your address. Shipping is charged now.</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={isVault}
                onClick={() => chooseMode("vault")}
                className={`text-left p-4 border transition-all ${isVault ? "border-[#2d2d2d] bg-[#f5f0eb]/50" : "border-gray-200 hover:border-gray-400"}`}
              >
                <span className="flex items-center gap-2 font-medium text-sm"><Archive className="w-4 h-4" /> Add to my Vault</span>
                <span className="block text-xs text-gray-500 mt-1">Pay now, keep it safe, ship later. Add more any time and pay shipping just once.</span>
              </button>
            </div>
            {isVault && (
              <p className="text-xs text-gray-600 mt-3 leading-relaxed">
                No delivery address is needed now. When you want your vault delivered, open{" "}
                <a href="/account/vault" className="underline font-medium">My Vault</a>, choose the items and pay the delivery charge for your state.
              </p>
            )}
          </section>

          {/* ORDER ITEMS */}
          <section className="mb-10">
            <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-gray-500 mb-4">
              Your Items ({items.reduce((sum, i) => sum + i.quantity, 0)})
            </h2>
            <div className="divide-y divide-gray-100">
              {items.map((item) => (
                <div key={item.product.id + (item.variantId || '')} className="flex gap-4 py-4 first:pt-0">
                  {/* Product Image */}
                  <div className="relative w-20 h-24 md:w-24 md:h-28 bg-[#f5f0eb] flex-shrink-0 overflow-hidden">
                    <Image
                      src={item.product.images[0]}
                      alt={item.product.name}
                      fill
                      className="object-contain p-1"
                    />
                  </div>
                  {/* Product Details */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <p className="font-medium text-sm leading-snug">{item.product.name}</p>
                      <p className="text-gray-400 text-xs mt-0.5">{item.product.category}</p>
                      {item.variantName && (
                        <p className="text-xs text-[#2d2d2d] mt-1">
                          <span className="bg-[#f5f0eb] px-2 py-0.5 rounded-sm">{item.variantName}</span>
                        </p>
                      )}
                    </div>
                    {/* Quantity Controls + Price */}
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center border border-gray-200">
                        <button
                          type="button"
                          onClick={() => {
                            if (item.quantity <= 1) {
                              removeFromCart(item.product.id, item.variantId);
                            } else {
                              updateQuantity(item.product.id, item.quantity - 1, item.variantId);
                            }
                          }}
                          className="w-8 h-8 flex items-center justify-center hover:bg-gray-50 transition-colors text-gray-500"
                        >
                          {item.quantity <= 1 ? <Trash2 className="w-3.5 h-3.5 text-red-400" /> : <Minus className="w-3.5 h-3.5" />}
                        </button>
                        <span className="w-8 h-8 flex items-center justify-center text-sm font-medium border-x border-gray-200">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.id, item.quantity + 1, item.variantId)}
                          className="w-8 h-8 flex items-center justify-center hover:bg-gray-50 transition-colors text-gray-500"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-right">
                        <PriceTag
                          price={item.product.price}
                          originalPrice={item.product.originalPrice}
                          quantity={item.quantity}
                          className="justify-end"
                          priceClassName="font-semibold text-sm"
                        />
                        {item.quantity > 1 && (
                          <p className="text-[11px] text-gray-400">₹{item.product.price.toLocaleString("en-IN")} each</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* More pieces that go with the bag */}
          <CheckoutSuggestions />

          {/* ============ FORM ============ */}
          <form id="checkout-form" onSubmit={handleSubmit} className="flex flex-col gap-8">
            {/* Contact Info */}
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-gray-500 mb-4">Contact Information</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1 font-medium">First Name *</label>
                  <input required type="text" name="firstName" value={formData.firstName} onChange={handleChange} className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1 font-medium">Last Name *</label>
                  <input required type="text" name="lastName" value={formData.lastName} onChange={handleChange} className={inputClass} />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs text-gray-500 mb-1 font-medium">Email *</label>
                  <div className="flex gap-2">
                    <input
                      id="checkout-email"
                      required
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      readOnly={isAuthenticated}

                      className={`${inputClass} ${isAuthenticated ? "bg-gray-50 text-gray-600" : ""} ${needsVerify && !isAuthenticated ? "!border-red-500 ring-1 ring-red-500" : ""}`}
                    />
                    {!isAuthenticated && !otpSent && (
                      <button
                        type="button"
                        onClick={sendEmailCode}
                        disabled={otpBusy}
                        className="px-4 border border-[#2d2d2d] text-[#2d2d2d] text-xs font-semibold tracking-[0.12em] uppercase whitespace-nowrap hover:bg-[#2d2d2d] hover:text-white transition-colors disabled:opacity-50"
                      >
                        {otpBusy ? "Sending…" : "Verify email"}
                      </button>
                    )}
                  </div>

                  {needsVerify && !isAuthenticated && (
                    <p className="mt-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 px-3 py-2" role="alert">
                      {otpSent ? "Enter the 6-digit code we emailed you to verify your email, then place your order." : "Please verify your email first. Tap “Verify email” to get a code."}
                    </p>
                  )}

                  {isAuthenticated && !emailVerifiedHere && (
                    <p className="text-xs text-gray-400 mt-2">Signed in. Your order updates will be sent to this email.</p>
                  )}

                  {emailVerifiedHere && (
                    <p className="text-xs text-green-700 mt-2 flex items-start gap-1.5">
                      <CheckCircle2 className="w-4 h-4 flex-shrink-0 -mt-0.5" />
                      <span>
                        Email verified. {accountCreated
                          ? "We've created your account and emailed you a password, so you can track your orders any time."
                          : "You're signed in to your account."}
                      </span>
                    </p>
                  )}

                  {!isAuthenticated && !otpSent && !otpError && (
                    <p className="text-xs text-gray-400 mt-2">
                      Verify your email to place your order. We&apos;ll send you a 6-digit code, so there&apos;s no password to remember.
                      Already have an account?{" "}
                      <a href="/login?redirect=/checkout" className="underline text-gray-500 hover:text-[#2d2d2d]">Sign in</a>
                    </p>
                  )}

                  {!isAuthenticated && otpSent && (
                    <div className="mt-3 border border-gray-200 bg-[#faf7f3] p-4">
                      <p className="text-sm text-gray-700">
                        We&apos;ve sent a 6-digit code to <strong>{formData.email.trim()}</strong>. Enter it below.
                      </p>
                      <div className="flex gap-2 mt-3">
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              verifyEmailCode();
                            }
                          }}
                          placeholder="6-digit code"
                          aria-label="6-digit verification code"
                          className="w-40 p-3 border border-gray-300 text-center text-lg tracking-[0.35em] font-mono focus:outline-none focus:border-[#2d2d2d] bg-white"
                        />
                        <button
                          type="button"
                          onClick={verifyEmailCode}
                          disabled={otpBusy || otpCode.length !== 6}
                          className="px-5 bg-[#2d2d2d] text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#1a1a1a] transition-colors disabled:opacity-50"
                        >
                          {otpBusy ? "Verifying…" : "Verify"}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs text-gray-500">
                        {otpCooldown > 0 ? (
                          <span>Resend code in {otpCooldown}s</span>
                        ) : (
                          <button type="button" onClick={sendEmailCode} disabled={otpBusy} className="underline hover:text-[#2d2d2d] disabled:opacity-50">
                            Resend code
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setOtpSent(false);
                            setOtpCode("");
                            setOtpError("");
                          }}
                          className="underline hover:text-[#2d2d2d]"
                        >
                          Change email
                        </button>
                      </div>
                    </div>
                  )}

                  {otpError && !isAuthenticated && (
                    <p className="text-xs text-red-600 mt-2" role="alert">
                      {otpError}
                    </p>
                  )}
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs text-gray-500 mb-1 font-medium">Mobile Number *</label>
                  <input required type="tel" name="phone" value={formData.phone} onChange={handleChange} className={inputClass} />
                </div>
              </div>
            </section>

            {!isVault && (
            <>
            {/* Delivery Address */}
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-gray-500 mb-4">Delivery Address</h2>

              {/* Saved Address Cards */}
              {savedAddresses.length > 0 && (
                <div className="flex flex-col gap-2.5 mb-5">
                  {savedAddresses.map((addr: any) => (
                    <label
                      key={addr.id}
                      className={`flex items-start gap-3 p-4 border cursor-pointer transition-all ${
                        selectedAddressId === addr.id
                          ? "border-[#2d2d2d] bg-[#f5f0eb]/30"
                          : "border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      <input
                        type="radio"
                        name="savedAddress"
                        value={addr.id}
                        checked={selectedAddressId === addr.id}
                        onChange={() => {
                          setSelectedAddressId(addr.id);
                          setFormData(prev => ({
                            ...prev,
                            address: addr.address || "",
                            city: addr.city || "",
                            state: addr.state || "",
                            pincode: addr.pincode || "",
                            phone: addr.phone || prev.phone,
                          }));
                        }}
                        className="w-4 h-4 mt-0.5 accent-[#2d2d2d]"
                      />
                      <div className="flex-1 text-sm">
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{addr.name}</p>
                          {addr.isDefault && (
                            <span className="text-[10px] font-semibold tracking-wider uppercase text-[#b8860b] bg-[#b8860b]/10 px-1.5 py-0.5">Default</span>
                          )}
                        </div>
                        <p className="text-gray-600 mt-0.5">{addr.address}, {addr.city}, {addr.state} - {addr.pincode}</p>
                        <p className="text-gray-400 text-xs mt-0.5">{addr.phone}</p>
                      </div>
                    </label>
                  ))}
                  <label
                    className={`flex items-center gap-3 p-4 border cursor-pointer transition-all ${
                      selectedAddressId === 'new'
                        ? "border-[#2d2d2d] bg-[#f5f0eb]/30"
                        : "border-gray-200 hover:border-gray-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name="savedAddress"
                      value="new"
                      checked={selectedAddressId === 'new'}
                      onChange={() => {
                        setSelectedAddressId('new');
                        setFormData(prev => ({
                          ...prev,
                          address: "",
                          city: "",
                          state: "",
                          pincode: "",
                        }));
                      }}
                      className="w-4 h-4 accent-[#2d2d2d]"
                    />
                    <span className="text-sm font-medium">+ Add a New Address</span>
                  </label>
                </div>
              )}

              {/* Address Form */}
              {(savedAddresses.length === 0 || selectedAddressId === 'new') && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs text-gray-500 mb-1 font-medium">Street Address *</label>
                    <input required type="text" name="address" value={formData.address} onChange={handleChange} placeholder="House no., Building, Street" className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1 font-medium">City *</label>
                    <input required type="text" name="city" value={formData.city} onChange={handleChange} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1 font-medium">State *</label>
                    <select required name="state" value={formData.state} onChange={handleChange} className={`${inputClass} ${!formData.state ? 'text-gray-400' : 'text-[#2d2d2d]'}`}>
                      <option value="" disabled>Select State</option>
                      {STATES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1 font-medium">PIN Code *</label>
                    <input required type="text" name="pincode" value={formData.pincode} onChange={handleChange} className={inputClass} />
                  </div>
                </div>
              )}
            </section>
            </>
            )}

            {/* Payment Method */}
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-gray-500 mb-4">Payment Method</h2>
              <div className="flex flex-col gap-2.5">
                <label className={`flex items-center gap-3 p-4 border cursor-pointer transition-all ${payMethod === "online" ? "border-[#2d2d2d] bg-[#f5f0eb]/30" : "border-gray-200 hover:border-gray-400"}`}>
                  <input type="radio" name="paymentMethod" value="online" checked={payMethod === "online"} onChange={() => setPayMethod("online")} className="w-4 h-4 accent-[#2d2d2d]" />
                  <div>
                    <span className="font-medium text-sm">Pay Online</span>
                    <p className="text-xs text-gray-400">UPI, Credit/Debit Cards, Netbanking</p>
                  </div>
                </label>
                {codAllowed && (
                  <label className={`flex items-center gap-3 p-4 border cursor-pointer transition-all ${payMethod === "cod" ? "border-[#2d2d2d] bg-[#f5f0eb]/30" : "border-gray-200 hover:border-gray-400"}`}>
                    <input type="radio" name="paymentMethod" value="cod" checked={payMethod === "cod"} onChange={() => setPayMethod("cod")} className="w-4 h-4 accent-[#2d2d2d]" />
                    <div>
                      <span className="font-medium text-sm">Cash on Delivery</span>
                      <p className="text-xs text-gray-400">Pay ₹{total.toLocaleString("en-IN")} in cash when your order arrives</p>
                    </div>
                  </label>
                )}
              </div>
            </section>

            {/* Place Order Button (visible on mobile below the form) */}
            <div className="lg:hidden">
              <button
                type="submit"
                onClick={(e) => {
                  if (!isAuthenticated && !belowMinimum) {
                    e.preventDefault();
                    promptVerifyEmail();
                  }
                }}
                disabled={isSubmitting || isVerifying || belowMinimum}
                className="bg-[#2d2d2d] text-white py-4 text-sm font-semibold tracking-[0.15em] uppercase w-full flex items-center justify-center gap-2 hover:bg-[#1a1a1a] transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Verifying Payment...
                  </>
                ) : isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  `${isVault ? "Pay & Add to Vault" : codAllowed && payMethod === "cod" ? "Place COD Order" : "Place Order"} — ₹${total.toLocaleString("en-IN")}`
                )}
              </button>
            </div>
          </form>
        </div>

        {/* ============ RIGHT COLUMN: Price Summary ============ */}
        <div className="w-full lg:w-[380px] flex-shrink-0">
          <div className="lg:sticky lg:top-24">
            <div className="bg-[#f5f0eb] p-6 md:p-8">
              <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-gray-500 mb-6">Price Details</h2>

              {/* Coupon Code */}
              <div className="mb-6">
                {appliedCoupon ? (
                  <div className="flex items-center justify-between bg-green-50 border border-green-200 p-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                      <span className="text-sm font-medium text-green-700">
                        {appliedCoupon.auto
                          ? `${appliedCoupon.label || "Offer"} applied automatically${appliedCoupon.freeShipping ? "" : ` — ₹${appliedCoupon.discountAmount} off`}`
                          : `${appliedCoupon.code} — ${appliedCoupon.freeShipping ? "free shipping" : appliedCoupon.discountAmount === 0 && appliedCoupon.enablesCod ? "Cash on Delivery unlocked" : `₹${appliedCoupon.discountAmount} off`}`}
                      </span>
                    </div>
                    <button onClick={removeCoupon} className="text-gray-400 hover:text-gray-600">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <div className="flex-1 flex items-center border border-gray-300 bg-white">
                      <Tag className="w-4 h-4 text-gray-400 ml-3" />
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => {
                          setCouponCode(e.target.value);
                          setCouponError("");
                        }}
                        placeholder="Coupon code"
                        className="flex-1 p-3 bg-transparent focus:outline-none text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={applyCoupon}
                      disabled={couponLoading || !couponCode.trim()}
                      className="px-4 py-3 bg-[#2d2d2d] text-white text-sm font-medium hover:bg-[#1a1a1a] transition-colors disabled:opacity-50"
                    >
                      {couponLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Apply"}
                    </button>
                  </div>
                )}
                {couponError && (
                  <p className="text-red-500 text-xs mt-2">{couponError}</p>
                )}
                {(!appliedCoupon || appliedCoupon.auto) && autoHints.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {autoHints.map((h) => (
                      <li key={h} className="text-xs text-[#7A5833] bg-[#faf6f1] border border-dashed border-[#d9c7b3] p-2.5 flex items-start gap-2">
                        <Tag className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                        <span>{h}. It is applied automatically.</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Free gift: unlocked (with its photo), or how much more to spend to unlock it */}
              <GiftProgress
                offers={giftOffers}
                subtotal={subtotal}
                className="mb-5"
                choices={giftChoices}
                onChoose={(offerId, optionId) => setGiftChoices((c) => ({ ...c, [offerId]: optionId }))}
              />

              <PriceBreakdown
                tone="store"
                className="mb-2"
                data={{
                  mrpTotal: items.reduce((sum, i) => sum + (i.product.originalPrice || i.product.price) * i.quantity, 0),
                  subtotal,
                  firstOrderDiscount: firstDiscount,
                  firstOrderPercent: firstOrderDiscount?.percentage,
                  couponDiscount,
                  couponCode: appliedCoupon?.code,
                  couponLabel: appliedCoupon?.label,
                  shippingState: shipping > 0 && !isVault ? formData.state || null : null,
                  shipping,
                  shippingNote: isVault ? "Paid when you deliver from your vault" : appliedCoupon?.freeShipping ? `Free shipping coupon (${appliedCoupon.code})` : null,
                  shippingValueText: isVault ? "At delivery" : null,
                  total,
                }}
              />
              {shipping > 0 && !formData.state && (
                <p className="text-xs text-gray-500 mb-2">
                  Select your state to see the exact shipping charge.
                </p>
              )}

              {/* Place Order Button (desktop) */}
              <button
                type="submit"
                form="checkout-form"
                onClick={(e) => {
                  if (!isAuthenticated && !belowMinimum) {
                    e.preventDefault();
                    promptVerifyEmail();
                  }
                }}
                disabled={isSubmitting || isVerifying || belowMinimum}
                className="hidden lg:flex bg-[#2d2d2d] text-white py-4 text-sm font-semibold tracking-[0.15em] uppercase w-full mt-6 items-center justify-center gap-2 hover:bg-[#1a1a1a] transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Verifying Payment...
                  </>
                ) : isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  `${isVault ? "Pay & Add to Vault" : codAllowed && payMethod === "cod" ? "Place COD Order" : "Place Order"} — ₹${total.toLocaleString("en-IN")}`
                )}
              </button>

              {/* Trust Signals */}
              <div className="mt-5 pt-5 border-t border-gray-300/50 flex flex-col gap-2.5 text-xs text-gray-500">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-green-600 flex-shrink-0" />
                  <span>100% Secure Payments</span>
                </div>
                {freeShippingEnabled && (
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-[#b8860b] flex-shrink-0" />
                    <span>
                      {freeShippingThreshold > 0
                        ? `Free delivery on orders above ₹${freeShippingThreshold.toLocaleString("en-IN")}`
                        : "Free delivery on all orders"}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
