"use client";

import { useState } from "react";
import { Loader2, ShieldCheck, ShieldAlert } from "lucide-react";
import Image from "next/image";
import { useToast } from "@/context/ToastContext";

export function AdminSecuritySettings() {
  const [loading, setLoading] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [verificationCode, setVerificationCode] = useState("");
  const [isSetup, setIsSetup] = useState(false);
  const { showToast } = useToast();

  const handleSetup = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/setup-2fa");
      const data = await res.json();
      if (res.ok && data.success) {
        setQrCodeUrl(data.qrCodeUrl);
        setSecret(data.secret);
        setRecoveryCodes(data.recoveryCodes);
        setIsSetup(true);
      } else {
        showToast(data.error || "Failed to setup 2FA");
      }
    } catch (e) {
      showToast("Error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/setup-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: verificationCode }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast("2FA successfully enabled!");
        setIsSetup(false);
        setQrCodeUrl("");
      } else {
        showToast(data.error || "Invalid code");
      }
    } catch (e) {
      showToast("Error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden mt-8">
      <div className="p-6 border-b border-gray-200 flex items-center gap-3">
        <ShieldCheck className="w-6 h-6 text-brand-charcoal" />
        <div>
          <h2 className="text-lg font-medium text-gray-900">Security & 2FA</h2>
          <p className="text-sm text-gray-500 mt-1">Protect your admin account with Two-Factor Authentication.</p>
        </div>
      </div>
      <div className="p-6">
        {!isSetup ? (
          <div>
            <p className="text-sm text-gray-700 mb-4">
              Two-factor authentication adds an extra layer of security to your account. 
              Once enabled, you will need to enter a 6-digit code from your authenticator app when logging in.
            </p>
            <button 
              onClick={handleSetup} 
              disabled={loading}
              className="btn-primary px-4 py-2 flex items-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Set up 2FA"}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-yellow-50 p-4 rounded-md border border-yellow-200">
               <div className="flex items-start gap-3">
                 <ShieldAlert className="w-5 h-5 text-yellow-600 mt-0.5" />
                 <div>
                   <h3 className="text-sm font-medium text-yellow-800">Save your recovery codes</h3>
                   <p className="text-xs text-yellow-700 mt-1">
                     If you lose access to your authenticator app, you can use these codes to log in. Each code can only be used once. 
                     Store them in a secure password manager.
                   </p>
                   <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-mono bg-white p-3 rounded border border-yellow-300">
                     {recoveryCodes.map((c, i) => <div key={i}>{c}</div>)}
                   </div>
                 </div>
               </div>
            </div>

            <div>
              <p className="text-sm font-medium text-gray-900 mb-2">1. Scan this QR code in your Authenticator app</p>
              <div className="bg-gray-50 p-4 inline-block rounded-md border border-gray-200">
                {qrCodeUrl && <Image src={qrCodeUrl} alt="2FA QR Code" width={150} height={150} />}
              </div>
              <p className="text-xs text-gray-500 mt-2">Or enter this secret manually: <span className="font-mono bg-gray-100 px-1 py-0.5 rounded">{secret}</span></p>
            </div>

            <div>
              <p className="text-sm font-medium text-gray-900 mb-2">2. Enter the 6-digit code</p>
              <div className="flex gap-3">
                <input 
                  type="text" 
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  placeholder="123456" 
                  className="px-3 py-2 border border-gray-300 rounded-md focus:ring-brand-charcoal focus:border-brand-charcoal"
                />
                <button 
                  onClick={handleVerify} 
                  disabled={loading || verificationCode.length < 6}
                  className="btn-primary px-4 py-2 flex items-center gap-2"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify & Enable"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}