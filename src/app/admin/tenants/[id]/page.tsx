"use client";
import { useEffect, useState, use } from "react";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import Link from "next/link";

interface Tenant {
  id: number; name: string; slug: string; domain: string; port: number;
  status: string; plan: string; commission_rate: number; monthly_fee: number;
  admin_username: string; admin_password: string; stripe_account_id: string;
  notes: string; created_at: string; updated_at: string;
}

interface Stats {
  totalBookings: number; totalRevenue: number; productsCount: number;
  recentBookings: { id: number; customer_name?: string; total?: number; amount?: number; created_at?: string }[];
  online: boolean;
}

interface Activity {
  id: number; action: string; details: string; created_at: string;
}

interface CommEntry {
  id: number; booking_id: number; booking_amount: number; commission_amount: number;
  status: string; created_at: string;
}

export default function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [commissions, setCommissions] = useState<CommEntry[]>([]);
  const [commSummary, setCommSummary] = useState({ pending: 0, collected: 0 });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Partial<Tenant>>({});
  const [saving, setSaving] = useState(false);

  async function loadTenant() {
    try {
      const [detailRes, statsRes, commRes] = await Promise.all([
        fetchWithAuth(`/api/tenants/${id}`),
        fetchWithAuth(`/api/tenants/${id}/stats`),
        fetchWithAuth(`/api/commissions?tenant_id=${id}`),
      ]);
      if (detailRes.ok) {
        const data = await detailRes.json();
        setTenant(data.tenant);
        setActivity(data.activity || []);
        setCommSummary({ pending: data.commissions?.pending || 0, collected: data.commissions?.collected || 0 });
        setForm(data.tenant);
      }
      if (statsRes.ok) {
        setStats(await statsRes.json());
      }
      if (commRes.ok) {
        const data = await commRes.json();
        setCommissions(data.entries || []);
      }
    } catch { /* skip */ }
    setLoading(false);
  }

  useEffect(() => { loadTenant(); }, [id]);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetchWithAuth(`/api/tenants/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: form.name,
          commission_rate: form.commission_rate,
          monthly_fee: form.monthly_fee,
          plan: form.plan,
          notes: form.notes,
          domain: form.domain,
          stripe_account_id: form.stripe_account_id,
        }),
      });
      if (res.ok) {
        setEditing(false);
        loadTenant();
      }
    } catch { /* skip */ }
    setSaving(false);
  }

  async function handleSuspendResume() {
    if (!tenant) return;
    const action = tenant.status === "suspended" ? "resume" : "suspend";
    if (!confirm(`Are you sure you want to ${action} "${tenant.name}"?`)) return;
    try {
      await fetchWithAuth(`/api/tenants/${id}/suspend`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      loadTenant();
    } catch { /* skip */ }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-brand border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (!tenant) {
    return <div className="text-center text-slate-500 py-20">Tenant not found</div>;
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin/tenants" className="text-slate-400 hover:text-slate-600">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-slate-900">{tenant.name}</h1>
          <p className="text-slate-500 text-sm">Port {tenant.port} &middot; {tenant.slug}</p>
        </div>
        <span className={`text-sm font-medium px-3 py-1 rounded-full ${
          tenant.status === "active" ? "bg-green-100 text-green-700" :
          tenant.status === "suspended" ? "bg-red-100 text-red-700" :
          "bg-yellow-100 text-yellow-700"
        }`}>
          {tenant.status}
        </span>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3 mb-6">
        <button
          onClick={handleSuspendResume}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            tenant.status === "suspended"
              ? "bg-success text-white hover:bg-green-700"
              : "bg-danger text-white hover:bg-red-700"
          }`}
        >
          {tenant.status === "suspended" ? "Resume Tenant" : "Suspend Tenant"}
        </button>
        {tenant.status === "active" && (
          <>
            <a
              href={`http://100.88.187.70:${tenant.port}/admin`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-brand text-white hover:bg-brand-dark transition-colors"
            >
              Open Booking Admin
            </a>
            <a
              href={`http://100.88.187.70:${tenant.port}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 transition-colors"
            >
              Open Booking Page
            </a>
          </>
        )}
        <button
          onClick={() => setEditing(!editing)}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 transition-colors"
        >
          {editing ? "Cancel Edit" : "Edit Info"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Tenant Info */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Tenant Info</h2>
            {editing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
                  <input type="text" value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Commission Rate (%)</label>
                    <input type="number" step="0.5" value={form.commission_rate || ""} onChange={(e) => setForm({ ...form, commission_rate: parseFloat(e.target.value) })} className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Monthly Fee ($)</label>
                    <input type="number" step="1" value={form.monthly_fee || ""} onChange={(e) => setForm({ ...form, monthly_fee: parseFloat(e.target.value) })} className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Plan</label>
                  <select value={form.plan || "standard"} onChange={(e) => setForm({ ...form, plan: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand">
                    <option value="free">Free</option>
                    <option value="standard">Standard</option>
                    <option value="premium">Premium</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Domain</label>
                  <input type="text" value={form.domain || ""} onChange={(e) => setForm({ ...form, domain: e.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand" placeholder="e.g. booking.clientsite.com" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
                  <textarea value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand resize-none" />
                </div>
                <button onClick={handleSave} disabled={saving} className="bg-brand hover:bg-brand-dark text-white font-semibold px-6 py-2 rounded-lg transition-colors disabled:opacity-50">
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {[
                  ["Name", tenant.name],
                  ["Slug", tenant.slug],
                  ["Port", tenant.port],
                  ["Plan", tenant.plan],
                  ["Commission Rate", `${tenant.commission_rate}%`],
                  ["Monthly Fee", `$${tenant.monthly_fee}`],
                  ["Domain", tenant.domain || "Not set"],
                  ["Admin Username", tenant.admin_username],
                  ["Created", new Date(tenant.created_at).toLocaleString()],
                  ["Updated", new Date(tenant.updated_at).toLocaleString()],
                ].map(([label, value]) => (
                  <div key={String(label)}>
                    <p className="text-xs text-slate-400 uppercase tracking-wider">{label}</p>
                    <p className="text-sm font-medium text-slate-900 mt-0.5">{value}</p>
                  </div>
                ))}
                {tenant.notes && (
                  <div className="col-span-2">
                    <p className="text-xs text-slate-400 uppercase tracking-wider">Notes</p>
                    <p className="text-sm text-slate-700 mt-0.5">{tenant.notes}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Stats from Tenant API */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Live Stats
              {stats && (
                <span className={`ml-2 text-xs font-medium px-2 py-0.5 rounded-full ${stats.online ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                  {stats.online ? "Online" : "Offline"}
                </span>
              )}
            </h2>
            {stats ? (
              <div>
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div className="bg-slate-50 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold text-slate-900">{stats.totalBookings}</p>
                    <p className="text-xs text-slate-500">Total Bookings</p>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold text-slate-900">${stats.totalRevenue.toFixed(2)}</p>
                    <p className="text-xs text-slate-500">Total Revenue</p>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold text-slate-900">{stats.productsCount}</p>
                    <p className="text-xs text-slate-500">Products</p>
                  </div>
                </div>
                {stats.recentBookings.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-slate-700 mb-2">Recent Bookings</h3>
                    <div className="space-y-2">
                      {stats.recentBookings.map((b, i) => (
                        <div key={i} className="flex items-center justify-between py-1.5 text-sm">
                          <span className="text-slate-700">{b.customer_name || `Booking #${b.id}`}</span>
                          <span className="text-slate-500">${(b.total || b.amount || 0).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-slate-400 text-sm">Unable to fetch stats</p>
            )}
          </div>

          {/* Commission History */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Commission History</h2>
            <div className="flex gap-4 mb-4">
              <div className="bg-yellow-50 rounded-lg px-4 py-2">
                <p className="text-lg font-bold text-yellow-700">${commSummary.pending.toFixed(2)}</p>
                <p className="text-xs text-yellow-600">Pending</p>
              </div>
              <div className="bg-green-50 rounded-lg px-4 py-2">
                <p className="text-lg font-bold text-green-700">${commSummary.collected.toFixed(2)}</p>
                <p className="text-xs text-green-600">Collected</p>
              </div>
            </div>
            {commissions.length === 0 ? (
              <p className="text-slate-400 text-sm">No commissions recorded</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="text-left text-xs font-semibold text-slate-500 py-2">Booking</th>
                    <th className="text-left text-xs font-semibold text-slate-500 py-2">Amount</th>
                    <th className="text-left text-xs font-semibold text-slate-500 py-2">Commission</th>
                    <th className="text-left text-xs font-semibold text-slate-500 py-2">Status</th>
                    <th className="text-left text-xs font-semibold text-slate-500 py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {commissions.slice(0, 10).map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 text-slate-700">#{c.booking_id}</td>
                      <td className="py-2 text-slate-700">${c.booking_amount.toFixed(2)}</td>
                      <td className="py-2 text-slate-700">${c.commission_amount.toFixed(2)}</td>
                      <td className="py-2">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${c.status === "collected" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>{c.status}</span>
                      </td>
                      <td className="py-2 text-slate-400">{new Date(c.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right column - Activity */}
        <div>
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Activity Log</h2>
            {activity.length === 0 ? (
              <p className="text-slate-400 text-sm">No activity recorded</p>
            ) : (
              <div className="space-y-4">
                {activity.map((a) => (
                  <div key={a.id} className="flex items-start gap-3">
                    <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                      a.action === "created" ? "bg-brand" :
                      a.action === "suspended" ? "bg-danger" :
                      a.action === "resumed" ? "bg-success" :
                      "bg-slate-400"
                    }`} />
                    <div>
                      <p className="text-sm text-slate-700">{a.details || a.action}</p>
                      <p className="text-xs text-slate-400">{new Date(a.created_at).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
