"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ToastProvider, useToast } from "@/context/ToastContext";
import { Building2, Loader2 } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

function AdminLoginForm() {
  const [email, setEmail] = useState("admin@treasuretrove.com");
  const [password, setPassword] = useState("adminpassword");
  const [loading, setLoading] = useState(false);
  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const router = useRouter();
  const { showToast } = useToast();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, source: 'admin' }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        if (data.requires2FA) {
           setRequires2FA(true);
           showToast("Please enter your 2FA code.");
        } else if (data.user?.role === "ADMIN") {
           showToast("Welcome back, Admin!");
           window.location.href = "/admin";
        } else {
           showToast("Access denied. Admin privileges required.");
        }
      } else {
        showToast(data.error || "Invalid credentials");
      }
    } catch (err) {
      showToast("An error occurred during login.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/admin/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: twoFactorCode }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
         showToast("Welcome back, Admin!");
         window.location.href = "/admin";
      } else {
         showToast(data.error || "Invalid 2FA code");
      }
    } catch (err) {
      showToast("An error occurred during verification.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex flex-col items-center mb-6 gap-3">
          <Image src="/logo.png" alt="Treasure Trove by Gurasim logo" width={80} height={80} priority />
          <h1 className="font-serif text-4xl font-semibold tracking-wider text-brand-charcoal">
            Treasure Trove
          </h1>
        </div>
        <h2 className="mt-2 text-center text-2xl font-medium tracking-tight text-gray-900">
          {requires2FA ? "Two-Factor Authentication" : "Welcome back"}
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          {requires2FA ? "Enter the 6-digit code from your authenticator app" : "Sign in to your admin dashboard"}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-sm border border-gray-200 sm:rounded-lg sm:px-10">
          {!requires2FA ? (
          <form className="space-y-6" onSubmit={handleLogin}>
            <div>
              <label htmlFor="email" className="block text-sm font-medium leading-6 text-gray-900">
                Email address
              </label>
              <div className="mt-2">
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-gray-900 sm:text-sm sm:leading-6 px-3"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium leading-6 text-gray-900">
                Password
              </label>
              <div className="mt-2">
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-gray-900 sm:text-sm sm:leading-6 px-3"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className="h-4 w-4 rounded border-gray-300 text-brand-charcoal focus:ring-brand-charcoal"
                />
                <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-900">
                  Remember me
                </label>
              </div>

              <div className="text-sm leading-6">
                <a href="#" className="font-semibold text-brand-charcoal hover:text-gray-600">
                  Forgot password?
                </a>
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full justify-center rounded-md bg-brand-charcoal px-3 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 mt-2 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Sign in"}
              </button>
            </div>
          </form>
          ) : (
          <form className="space-y-6" onSubmit={handleVerify2FA}>
            <div>
              <label htmlFor="totp" className="block text-sm font-medium leading-6 text-gray-900">
                Authenticator Code
              </label>
              <div className="mt-2">
                <input
                  id="totp"
                  name="totp"
                  type="text"
                  autoComplete="one-time-code"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  required
                  placeholder="123456"
                  className="block w-full rounded-md border-0 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-gray-900 sm:text-sm sm:leading-6 px-3 tracking-widest text-center text-xl"
                />
              </div>
              <p className="mt-2 text-xs text-gray-500">
                You can also use one of your recovery codes if you lost access to your device.
              </p>
            </div>
            <div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full justify-center rounded-md bg-brand-charcoal px-3 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 mt-2 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Verify Code"}
              </button>
            </div>
            <div className="text-center text-sm">
               <button type="button" onClick={() => setRequires2FA(false)} className="text-brand-charcoal font-medium hover:underline">
                  Back to login
               </button>
            </div>
          </form>
          )}

          {!requires2FA && (
            <div className="mt-6 text-center text-xs text-gray-500">
              Demo credentials are pre-filled. You must have an Admin account.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <ToastProvider>
      <AdminLoginForm />
    </ToastProvider>
  );
}
