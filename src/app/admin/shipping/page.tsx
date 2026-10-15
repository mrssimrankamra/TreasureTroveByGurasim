"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, Truck } from "lucide-react";

interface Rates {
  byState: Record<string, number>;
  other: number;
  sirsa?: number;
}

export default function AdminShippingPage() {
  const [states, setStates] = useState<string[]>([]);
  const [fees, setFees] = useState<Record<string, string>>({});
  const [other, setOther] = useState("");
  const [sirsa, setSirsa] = useState("");
  const [saved, setSaved] = useState<{ fees: Record<string, string>; other: string; sirsa: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [query, setQuery] = useState("");
  const [bulk, setBulk] = useState("");

  useEffect(() => {
    fetch("/api/admin/shipping-rates")
      .then((r) => r.json())
      .then((data: { rates?: Rates; states?: string[]; error?: string }) => {
        if (!data.rates || !data.states) throw new Error(data.error || "Failed to load");
        const f: Record<string, string> = {};
        // A state without its own charge uses the "other states" charge
        for (const s of data.states) f[s] = String(data.rates.byState[s] ?? data.rates.other);
        setStates(data.states);
        setFees(f);
        setOther(String(data.rates.other));
        setSirsa(String(data.rates.sirsa ?? 50));
        setSaved({ fees: f, other: String(data.rates.other), sirsa: String(data.rates.sirsa ?? 50) });
      })
      .catch(() => setMessage({ type: "error", text: "Could not load the shipping charges. Please refresh the page." }))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(
    () => states.filter((s) => s.toLowerCase().includes(query.trim().toLowerCase())),
    [states, query]
  );

  const isWhole = (v: string) => /^\d+$/.test(v.trim());
  const allValid = states.every((s) => isWhole(fees[s] ?? "")) && isWhole(other) && isWhole(sirsa);
  const changed = !!saved && (saved.other !== other || saved.sirsa !== sirsa || states.some((s) => saved.fees[s] !== fees[s]));

  const applyToAll = () => {
    if (!isWhole(bulk)) return;
    const v = String(Number(bulk));
    const f: Record<string, string> = {};
    for (const s of states) f[s] = v;
    setFees(f);
    setOther(v);
    setSirsa(v);
    setMessage(null);
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const byState: Record<string, number> = {};
      for (const s of states) byState[s] = Number(fees[s]);
      const res = await fetch("/api/admin/shipping-rates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ byState, other: Number(other), sirsa: Number(sirsa) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setMessage({ type: "error", text: data.error || "Could not save the shipping charges" });
        return;
      }
      setSaved({ fees: { ...fees }, other, sirsa });
      setMessage({ type: "ok", text: "Shipping charges saved. Checkout uses them from now on." });
    } catch {
      setMessage({ type: "error", text: "Network error. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  const input = "w-28 pl-7 pr-2 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:border-gray-900";

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-24">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
          <Truck className="w-6 h-6 text-gray-500" /> Shipping charges
        </h1>
        <p className="text-gray-500 mt-1">
          Set the shipping charge for each state. Checkout charges the amount of the state the customer delivers to.
          Orders above the free-shipping amount (Coupons page) and free-shipping coupons still ship free.
        </p>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-end gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Same charge for all states</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
            <input
              type="text"
              inputMode="numeric"
              value={bulk}
              onChange={(e) => setBulk(e.target.value.replace(/\D/g, ""))}
              placeholder="e.g. 80"
              className={input}
              aria-label="Charge to apply to all states"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={applyToAll}
          disabled={!isWhole(bulk)}
          className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Apply to all
        </button>
        <p className="text-xs text-gray-400 sm:ml-2">You can then change individual states. Nothing is saved until you press Save.</p>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search states…"
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:border-gray-900"
            />
          </div>
        </div>

        <ul className="divide-y divide-gray-100">
          {visible.map((s) => {
            const bad = !isWhole(fees[s] ?? "");
            return (
              <li key={s} className="flex items-center justify-between gap-4 px-4 py-2.5">
                <span className="text-sm text-gray-800">{s}</span>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={fees[s] ?? ""}
                    onChange={(e) => {
                      setFees((prev) => ({ ...prev, [s]: e.target.value.replace(/\D/g, "") }));
                      setMessage(null);
                    }}
                    className={`${input} ${bad ? "border-red-400" : ""}`}
                    aria-label={`Shipping charge for ${s}`}
                  />
                </div>
              </li>
            );
          })}
          {visible.length === 0 && <li className="px-4 py-6 text-sm text-gray-500 text-center">No state matches “{query}”.</li>}
        </ul>

        <div className="flex items-center justify-between gap-4 px-4 py-3 border-t border-gray-200">
          <div>
            <p className="text-sm font-medium text-gray-800">Sirsa city (Haryana)</p>
            <p className="text-xs text-gray-500">Local delivery. Used instead of the Haryana charge when the city is Sirsa (or &quot;Sisra&quot;).</p>
          </div>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
            <input
              type="text"
              inputMode="numeric"
              value={sirsa}
              onChange={(e) => {
                setSirsa(e.target.value.replace(/\D/g, ""));
                setMessage(null);
              }}
              className={`${input} ${!isWhole(sirsa) ? "border-red-400" : ""}`}
              aria-label="Shipping charge for Sirsa city"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 px-4 py-3 bg-gray-50 border-t border-gray-200">
          <div>
            <p className="text-sm font-medium text-gray-800">Any other / not listed</p>
            <p className="text-xs text-gray-500">Used when a customer picks &quot;Other&quot; or a state that is not in the list.</p>
          </div>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
            <input
              type="text"
              inputMode="numeric"
              value={other}
              onChange={(e) => {
                setOther(e.target.value.replace(/\D/g, ""));
                setMessage(null);
              }}
              className={`${input} ${!isWhole(other) ? "border-red-400" : ""}`}
              aria-label="Shipping charge for other states"
            />
          </div>
        </div>
      </div>

      <div className="sticky bottom-4 bg-white rounded-lg border border-gray-200 shadow-md p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm min-h-[1.25rem]">
          {message ? (
            <span className={message.type === "ok" ? "text-green-700" : "text-red-600"} role={message.type === "error" ? "alert" : "status"}>
              {message.text}
            </span>
          ) : !allValid ? (
            <span className="text-red-600">Enter a whole-rupee charge for every state, Sirsa and the other row (0 for free).</span>
          ) : changed ? (
            <span className="text-gray-500">You have unsaved changes.</span>
          ) : (
            <span className="text-gray-400">All changes saved.</span>
          )}
        </div>
        <button
          type="button"
          onClick={save}
          disabled={saving || !allValid || !changed}
          className="px-5 py-2 bg-gray-900 text-white text-sm font-medium rounded-md hover:bg-gray-800 disabled:opacity-50 flex items-center gap-2"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save charges
        </button>
      </div>
    </div>
  );
}
