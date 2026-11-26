import React, { useEffect, useState } from 'react';
import { getSettings, updateCmsSettings } from '../../services/adminService';
import Button from '../../components/Button';
import Input from '../../components/Input';
import { Sparkles, Plus, Trash2, Image as ImageIcon, Zap } from 'lucide-react';
import toast from 'react-hot-toast';

const ContentManagement = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banners, setBanners] = useState([]);
  const [flashSale, setFlashSale] = useState({
    isActive: false,
    title: 'Flash Sale',
    discountPercent: 15,
    endTime: '',
  });

  useEffect(() => {
    const fetchCms = async () => {
      try {
        const data = await getSettings();
        setBanners(data.banners || []);
        if (data.flashSale) {
          setFlashSale({
            isActive: Boolean(data.flashSale.isActive),
            title: data.flashSale.title || 'Flash Sale',
            discountPercent: data.flashSale.discountPercent ?? 15,
            endTime: data.flashSale.endTime
              ? new Date(data.flashSale.endTime).toISOString().slice(0, 16)
              : '',
          });
        }
      } catch (error) {
        console.error(error);
        toast.error('Failed to load CMS settings');
      }
      setLoading(false);
    };
    fetchCms();
  }, []);

  const addBanner = () => {
    setBanners((prev) => [
      ...prev,
      { title: '', subtitle: '', imageUrl: '', link: '/products', isActive: true },
    ]);
  };

  const updateBanner = (idx, field, value) => {
    setBanners((prev) => prev.map((b, i) => (i === idx ? { ...b, [field]: value } : b)));
  };

  const removeBanner = (idx) => {
    setBanners((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateCmsSettings({
        banners,
        flashSale: {
          ...flashSale,
          discountPercent: Number(flashSale.discountPercent) || 0,
          endTime: flashSale.endTime ? new Date(flashSale.endTime).toISOString() : null,
        },
      });
      toast.success('Banners & Flash Sale updated!');
    } catch (error) {
      console.error(error);
      toast.error('Failed to save CMS settings');
    }
    setSaving(false);
  };

  if (loading) {
    return <div className="p-8 text-gray-500">Loading CMS settings...</div>;
  }

  return (
    <form onSubmit={handleSave} className="max-w-5xl space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Sparkles size={24} className="text-primary" /> Banners & Flash Sale CMS
          </h1>
          <p className="text-gray-500 mt-1">Manage homepage promotional banners and timed flash sales.</p>
        </div>
        <Button type="submit" isLoading={saving} className="rounded-xl">
          Save Changes
        </Button>
      </div>

      {/* Flash Sale Section */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Zap size={20} className="text-amber-500" /> Flash Sale Campaign
          </h2>
          <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold">
            <input
              type="checkbox"
              checked={flashSale.isActive}
              onChange={(e) => setFlashSale({ ...flashSale, isActive: e.target.checked })}
              className="w-4 h-4 rounded text-primary"
            />
            Active on Storefront
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input
            label="Campaign Title"
            value={flashSale.title}
            onChange={(e) => setFlashSale({ ...flashSale, title: e.target.value })}
            placeholder="Weekend Mega Flash Sale"
          />
          <Input
            label="Discount (%)"
            type="number"
            min="0"
            max="90"
            value={flashSale.discountPercent}
            onChange={(e) => setFlashSale({ ...flashSale, discountPercent: e.target.value })}
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Date & Time</label>
            <input
              type="datetime-local"
              value={flashSale.endTime}
              onChange={(e) => setFlashSale({ ...flashSale, endTime: e.target.value })}
              className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:border-primary outline-none"
            />
          </div>
        </div>
      </div>

      {/* Banners Section */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <ImageIcon size={20} className="text-primary" /> Homepage Hero Banners
          </h2>
          <Button type="button" variant="outline" onClick={addBanner} className="rounded-xl flex items-center gap-1 text-sm">
            <Plus size={16} /> Add Banner
          </Button>
        </div>

        {banners.length === 0 ? (
          <p className="text-sm text-gray-500 py-6 text-center">No banners added yet. Click "Add Banner" to create one.</p>
        ) : (
          <div className="space-y-4">
            {banners.map((banner, idx) => (
              <div key={idx} className="p-4 border border-gray-200 rounded-xl space-y-4 bg-gray-50/40">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold uppercase text-gray-500">Banner #{idx + 1}</span>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={banner.isActive}
                        onChange={(e) => updateBanner(idx, 'isActive', e.target.checked)}
                      />
                      Active
                    </label>
                    <button
                      type="button"
                      onClick={() => removeBanner(idx)}
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Title"
                    value={banner.title}
                    onChange={(e) => updateBanner(idx, 'title', e.target.value)}
                    placeholder="Summer Collection 2026"
                  />
                  <Input
                    label="Subtitle"
                    value={banner.subtitle}
                    onChange={(e) => updateBanner(idx, 'subtitle', e.target.value)}
                    placeholder="Up to 40% off on new arrivals"
                  />
                  <Input
                    label="Image URL"
                    value={banner.imageUrl}
                    onChange={(e) => updateBanner(idx, 'imageUrl', e.target.value)}
                    placeholder="https://..."
                  />
                  <Input
                    label="Target Link"
                    value={banner.link}
                    onChange={(e) => updateBanner(idx, 'link', e.target.value)}
                    placeholder="/products"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </form>
  );
};

export default ContentManagement;
