"use client";

import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Image as ImageIcon, Loader2 } from "lucide-react";
import Image from "next/image";

type Campaign = {
  id: string;
  name: string;
  title: string | null;
  subtitle: string | null;
  image: string;
  link: string | null;
  type: string;
  position: number;
  isActive: boolean;
};

export default function AdminBannersPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    title: "",
    subtitle: "",
    image: "",
    link: "",
    type: "BANNER",
    position: 0,
    isActive: true
  });

  const fetchCampaigns = async () => {
    try {
      const res = await fetch("/api/admin/banners");
      const data = await res.json();
      if (data.campaigns) {
        setCampaigns(data.campaigns);
      }
    } catch (error) {
      console.error("Failed to fetch campaigns", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const data = new FormData();
    data.append("file", file);

    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: data,
      });
      const result = await res.json();
      if (result.success) {
        setFormData(prev => ({ ...prev, image: result.url }));
      } else {
        alert("Upload failed: " + result.error);
      }
    } catch (error) {
      console.error("Upload error", error);
      alert("Error uploading image");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      const url = editingId ? `/api/admin/banners/${editingId}` : "/api/admin/banners";
      const method = editingId ? "PUT" : "POST";
      
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });
      
      const result = await res.json();
      if (result.success) {
        setShowModal(false);
        resetForm();
        fetchCampaigns();
      } else {
        alert("Failed to save: " + result.error);
      }
    } catch (error) {
      console.error("Save error", error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this banner?")) return;
    
    try {
      const res = await fetch(`/api/admin/banners/${id}`, { method: "DELETE" });
      const result = await res.json();
      if (result.success) {
        fetchCampaigns();
      }
    } catch (error) {
      console.error("Delete error", error);
    }
  };

  const openModal = (campaign?: Campaign) => {
    if (campaign) {
      setEditingId(campaign.id);
      setFormData({
        name: campaign.name,
        title: campaign.title || "",
        subtitle: campaign.subtitle || "",
        image: campaign.image,
        link: campaign.link || "",
        type: campaign.type,
        position: campaign.position,
        isActive: campaign.isActive
      });
    } else {
      resetForm();
    }
    setShowModal(true);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      name: "",
      title: "",
      subtitle: "",
      image: "",
      link: "",
      type: "BANNER",
      position: 0,
      isActive: true
    });
  };

  if (loading) {
    return <div className="p-8 text-white flex justify-center"><Loader2 className="animate-spin" /></div>;
  }

  return (
    <div className="p-8 text-gray-100 bg-gray-900 min-h-screen">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold">Banners & Campaigns</h1>
        <button 
          onClick={() => openModal()}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded flex items-center gap-2"
        >
          <Plus size={20} /> Add Campaign
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {campaigns.map(camp => (
          <div key={camp.id} className="bg-gray-800 rounded-lg overflow-hidden border border-gray-700">
            <div className="h-48 relative bg-gray-900 flex items-center justify-center">
              {camp.image ? (
                <Image src={camp.image} alt={camp.name} fill className="object-cover" />
              ) : (
                <ImageIcon className="text-gray-600 w-12 h-12" />
              )}
              <div className="absolute top-2 right-2 flex gap-2">
                <span className={`px-2 py-1 text-xs rounded font-semibold ${camp.isActive ? 'bg-green-500 text-white' : 'bg-red-500 text-white'}`}>
                  {camp.isActive ? 'Active' : 'Inactive'}
                </span>
                <span className="px-2 py-1 text-xs rounded font-semibold bg-gray-700 text-gray-300">
                  {camp.type}
                </span>
              </div>
            </div>
            <div className="p-4">
              <h3 className="font-semibold text-lg text-white mb-1">{camp.name}</h3>
              {camp.title && <p className="text-sm text-gray-400">{camp.title}</p>}
              <div className="mt-4 flex justify-end gap-2">
                <button onClick={() => openModal(camp)} className="p-2 bg-gray-700 hover:bg-gray-600 rounded text-blue-400">
                  <Edit size={16} />
                </button>
                <button onClick={() => handleDelete(camp.id)} className="p-2 bg-gray-700 hover:bg-gray-600 rounded text-red-400">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        ))}
        {campaigns.length === 0 && (
          <div className="col-span-full text-center py-12 text-gray-500">
            No campaigns found. Create one to display banners on the site.
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-lg p-6 w-full max-w-xl border border-gray-700 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">{editingId ? 'Edit Campaign' : 'New Campaign'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Image</label>
                <div className="flex items-center gap-4">
                  <div className="w-24 h-24 bg-gray-900 border border-gray-700 flex items-center justify-center relative overflow-hidden rounded">
                    {formData.image ? (
                      <Image src={formData.image} alt="Preview" fill className="object-cover" />
                    ) : (
                      <ImageIcon className="text-gray-600" />
                    )}
                  </div>
                  <div>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" id="imageUpload" />
                    <label htmlFor="imageUpload" className="bg-gray-700 hover:bg-gray-600 px-3 py-2 rounded cursor-pointer text-sm inline-flex items-center gap-2">
                      {uploading ? <Loader2 className="animate-spin w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
                      Upload Image
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Name</label>
                  <input required type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Type</label>
                  <select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-white">
                    <option value="BANNER">Banner</option>
                    <option value="REEL">Reel</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Title (Optional)</label>
                  <input type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Subtitle (Optional)</label>
                  <input type="text" value={formData.subtitle} onChange={e => setFormData({...formData, subtitle: e.target.value})} className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-white" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Link URL (Optional)</label>
                <input type="text" value={formData.link} onChange={e => setFormData({...formData, link: e.target.value})} className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-white" />
              </div>

              <div className="flex items-center gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Position</label>
                  <input type="number" value={formData.position} onChange={e => setFormData({...formData, position: parseInt(e.target.value) || 0})} className="w-24 bg-gray-900 border border-gray-700 rounded p-2 text-white" />
                </div>
                <div className="flex items-center gap-2 mt-6">
                  <input type="checkbox" id="isActive" checked={formData.isActive} onChange={e => setFormData({...formData, isActive: e.target.checked})} className="w-4 h-4" />
                  <label htmlFor="isActive" className="text-sm font-medium">Active</label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-gray-700">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded text-white">Cancel</button>
                <button type="submit" disabled={saving || uploading} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded text-white flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Campaign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
