"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Power } from "lucide-react";
import { DEFAULT_MAINTENANCE_MESSAGE, DEFAULT_MAINTENANCE_TITLE } from "@/lib/maintenance-defaults";

interface Form {
  enabled: boolean;
  title: string;
  message: string;
  backAt: string;
}

export default function MaintenancePage() {
  const [form, setForm] = useState<Form | null>(null);
  const [saved, setSaved] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/maintenance")
      .then((r) => r.json())
      .then((data: Form) => {
        setForm(data);
        setSaved(data);
      })
      .catch(() => setError("Could not load the settings. Please refresh."));
  }, []);

  const save = async (next: Form) => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/maintenance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error();
      const data: Form = await res.json();
      setForm(data);
      setSaved(data);
    } catch {
      setError("Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!form || !saved) {
    return (
      <div className="max-w-3xl mx-auto py-20 text-center text-gray-500">
        {error || <Loader2 className="w-6 h-6 animate-spin mx-auto" />}
      </div>
    );
  }

  const toggle = () => {
    const turningOn = !saved.enabled;
    const ok = confirm(
      turningOn
        ? "Close the store now? Customers will see the maintenance page and won't be able to browse or place orders. You can still use the admin and browse the store while you are logged in."
        : "Open the store to customers again?"
    );
    if (ok) save({ ...form, enabled: turningOn });
  };

  const dirty = form.title !== saved.title || form.message !== saved.message || form.backAt !== saved.backAt;

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-12">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Maintenance Mode</h1>
        <p className="text-gray-500 mt-1">Close the store to customers for a while. Switching it takes effect within about 10 seconds.</p>
      </div>

      <div className={`rounded-lg border shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${saved.enabled ? "bg-amber-50 border-amber-300" : "bg-white border-gray-200"}`}>
        <div className="flex items-start gap-3">
          {saved.enabled ? <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" /> : <Power className="w-6 h-6 text-green-600 shrink-0" />}
          <div>
            <p className="font-medium text-gray-900">{saved.enabled ? "The store is CLOSED to customers" : "The store is open"}</p>
            <p className="text-sm text-gray-600 mt-1">
              {saved.enabled
                ? "Visitors see the message below. You can still browse the store while logged in to admin. Payments already in progress will still complete."
                : "Customers can browse and order as normal."}
            </p>
          </div>
        </div>
        <button
          onClick={toggle}
          disabled={saving}
          className={`shrink-0 px-5 py-2.5 rounded-md text-sm font-medium text-white disabled:opacity-60 ${saved.enabled ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}`}
        >
          {saving ? "Please wait…" : saved.enabled ? "Open the store" : "Close the store"}
        </button>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">Message customers will see</h2>
          <p className="text-sm text-gray-500 mt-1">Leave a field empty to use the default wording.</p>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Heading</label>
            <input
              value={form.title}
              maxLength={120}
              placeholder={DEFAULT_MAINTENANCE_TITLE}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
            <textarea
              rows={5}
              value={form.message}
              maxLength={800}
              placeholder={DEFAULT_MAINTENANCE_MESSAGE}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">When we'll be back (optional)</label>
            <input
              value={form.backAt}
              maxLength={80}
              placeholder="e.g. around 6 PM today"
              onChange={(e) => setForm({ ...form, backAt: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm"
            />
            <p className="text-xs text-gray-500 mt-1">Shown as "We expect to be back …".</p>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
        <div className="bg-gray-50 px-6 py-4 border-t border-gray-200 flex items-center justify-between gap-3">
          <a href="/maintenance" target="_blank" rel="noopener noreferrer" className="text-sm text-gray-700 hover:underline">
            Preview the page ↗ (save first)
          </a>
          <button
            onClick={() => save(form)}
            disabled={saving || !dirty}
            className="btn-primary px-4 py-2 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save message"}
          </button>
        </div>
      </div>
    </div>
  );
}
