"use client";

import { useState } from "react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { BRAND } from "@/config/brand";
import { Loader2 } from "lucide-react";

export default function ContactPage() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess(false);

    const formData = new FormData(e.currentTarget);
    const data = {
      name: formData.get("name"),
      email: formData.get("email"),
      message: formData.get("message"),
    };

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) throw new Error("Failed to send message");
      
      setSuccess(true);
      (e.target as HTMLFormElement).reset();
    } catch (err: any) {
      setError("Something went wrong. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 md:px-8 py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Contact Us" }]} />
      
      <h1 className="font-serif text-4xl md:text-5xl font-medium mb-12 text-center">
        Get in Touch
      </h1>
      
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-16">
        <div>
          <h2 className="font-serif text-2xl font-medium mb-6 border-b border-brand-champagne pb-2">Send us a message</h2>
          <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-2">
              <label htmlFor="name" className="text-sm font-medium uppercase tracking-wider text-gray-500">Name</label>
              <input type="text" id="name" name="name" required className="p-3 border border-gray-300 focus:outline-none focus:border-brand-charcoal bg-transparent" />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="text-sm font-medium uppercase tracking-wider text-gray-500">Email</label>
              <input type="email" id="email" name="email" required className="p-3 border border-gray-300 focus:outline-none focus:border-brand-charcoal bg-transparent" />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="message" className="text-sm font-medium uppercase tracking-wider text-gray-500">Message</label>
              <textarea id="message" name="message" required rows={5} className="p-3 border border-gray-300 focus:outline-none focus:border-brand-charcoal bg-transparent"></textarea>
            </div>
            
            {error && <p className="text-red-500 text-sm">{error}</p>}
            {success && <p className="text-green-600 text-sm font-medium p-3 bg-green-50 border border-green-200 rounded">Your message has been sent successfully!</p>}
            
            <button type="submit" disabled={loading} className="btn-primary self-start min-w-[160px] flex items-center justify-center">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Send Message"}
            </button>
          </form>
        </div>
        
        <div className="bg-brand-champagne p-8 md:p-12 flex flex-col gap-8">
          <div>
            <h3 className="font-medium uppercase tracking-wider text-sm mb-2 text-gray-500">Customer Support</h3>
            <p className="text-lg font-medium">{BRAND.contact.email}</p>
            <p className="text-lg font-medium">{BRAND.contact.phone}</p>
          </div>
          <div>
            <h3 className="font-medium uppercase tracking-wider text-sm mb-2 text-gray-500">Business Hours</h3>
            <p className="text-gray-700">{BRAND.businessHours}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
