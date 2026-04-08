"use client";
import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  // Password change
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetchWithAuth("/api/settings");
        if (res.ok) {
          const data = await res.json();
          setSettings(data.settings || {});
        }
      } catch { /* skip */ }
      setLoading(false);
    }
    load();
  }, []);

  async function handleSave() {
    setSaving(true);
    setMsg("");
    try {
      const res = await fetchWithAuth("/api/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setMsg("Settings saved successfully");
      } else {
        setMsg("Failed to save settings");
      }
    } catch {
      setMsg("Network error");
    }
    setSaving(false);
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg("");
    setPwSaving(true);
    try {
      const res = await fetchWithAuth("/api/settings/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPw, new_password: newPw }),
      });
      const data = await res.json();
      if (res.ok) {
        setPwMsg("Password changed successfully");
        setCurrentPw("");
        setNewPw("");
      } else {
        setPwMsg(data.error || "Failed to change password");
      }
    } catch {
      setPwMsg("Network error");
    }
    setPwSaving(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-brand border-t-transparent rounded-full"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-slate-500 mt-1">Platform configuration</p>
      </div>

      <div className="max-w-2xl space-y-6">
        {/* Default Settings */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Default Tenant Settings</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Default Commission Rate (%)</label>
              <input
                type="number"
                step="0.5"
                value={settings.default_commission_rate || "10"}
                onChange={(e) => setSettings({ ...settings, default_commission_rate: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Default Plan</label>
              <select
                value={settings.default_plan || "standard"}
                onChange={(e) => setSettings({ ...settings, default_plan: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="free">Free</option>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Default Monthly Fee ($)</label>
              <input
                type="number"
                step="1"
                value={settings.default_monthly_fee || "0"}
                onChange={(e) => setSettings({ ...settings, default_monthly_fee: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand"
              />
            </div>

            {msg && (
              <div className={`text-sm px-3 py-2 rounded-lg ${msg.includes("success") ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                {msg}
              </div>
            )}

            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-brand hover:bg-brand-dark text-white font-semibold px-6 py-2 rounded-lg transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>

        {/* Change Password */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Change Password</h2>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Current Password</label>
              <input
                type="password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">New Password</label>
              <input
                type="password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand"
                required
                minLength={6}
              />
            </div>

            {pwMsg && (
              <div className={`text-sm px-3 py-2 rounded-lg ${pwMsg.includes("success") ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                {pwMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={pwSaving}
              className="bg-brand hover:bg-brand-dark text-white font-semibold px-6 py-2 rounded-lg transition-colors disabled:opacity-50"
            >
              {pwSaving ? "Changing..." : "Change Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
