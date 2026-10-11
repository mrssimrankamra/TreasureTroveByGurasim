"use client";

import { use, useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { InvoiceDocument } from "@/components/invoice/InvoiceDocument";

export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/account/orders/${id}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) setError(data.error);
        else {
          setOrder(data.order);
          // Automatically trigger print dialog once data is loaded (optional, but nice UX)
          setTimeout(() => window.print(), 500);
        }
      })
      .catch(() => setError("Failed to load invoice"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-gray-500" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="text-center py-16">
        <h2 className="text-2xl mb-4">Invoice not found</h2>
        <p className="text-gray-500">{error}</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-100 print:bg-white min-h-screen py-6 print:py-0">
      <div className="mx-auto max-w-[210mm]">
        <div className="flex justify-end mb-4 px-4 print:hidden">
          <button
            onClick={() => window.print()}
            className="px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded hover:bg-gray-800 transition-colors"
          >
            Print Invoice
          </button>
        </div>
        <InvoiceDocument order={order} />
      </div>
    </div>
  );
}
