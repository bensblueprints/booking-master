"use client";
import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

interface CommEntry {
  id: number; tenant_id: number; tenant_name: string; tenant_slug: string;
  booking_id: number; booking_amount: number; commission_amount: number;
  status: string; created_at: string;
}

interface Tenant { id: number; name: string; }

export default function CommissionsPage() {
  const [entries, setEntries] = useState<CommEntry[]>([]);
  const [summary, setSummary] = useState({ total_pending: 0, total_collected: 0 });
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [filterTenant, setFilterTenant] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  async function load() {
    try {
      const params = new URLSearchParams();
      if (filterTenant) params.set("tenant_id", filterTenant);
      if (filterStatus) params.set("status", filterStatus);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);

      const [commRes, tenantsRes] = await Promise.all([
        fetchWithAuth(`/api/commissions?${params}`),
        fetchWithAuth("/api/tenants"),
      ]);
      if (commRes.ok) {
        const data = await commRes.json();
        setEntries(data.entries || []);
        setSummary(data.summary || { total_pending: 0, total_collected: 0 });
      }
      if (tenantsRes.ok) {
        const data = await tenantsRes.json();
        setTenants(data.tenants || []);
      }
    } catch { /* skip */ }
    setLoading(false);
  }

  useEffect(() => { load(); }, [filterTenant, filterStatus, dateFrom, dateTo]);

  function toggleSelect(id: number) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  }

  function toggleAll() {
    const pendingIds = entries.filter((e) => e.status === "pending").map((e) => e.id);
    if (selected.size === pendingIds.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(pendingIds));
    }
  }

  async function handleCollect() {
    if (selected.size === 0) return;
    if (!confirm(`Mark ${selected.size} commission(s) as collected?`)) return;
    try {
      await fetchWithAuth("/api/commissions/collect", {
        method: "POST",
        body: JSON.stringify({ ids: Array.from(selected) }),
      });
      setSelected(new Set());
      load();
    } catch { /* skip */ }
  }

  function exportCsv() {
    const headers = ["Tenant", "Booking ID", "Booking Amount", "Commission Amount", "Status", "Date"];
    const rows = entries.map((e) => [
      e.tenant_name, e.booking_id, e.booking_amount.toFixed(2), e.commission_amount.toFixed(2), e.status, e.created_at,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `commissions-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // This month's commissions
  const now = new Date();
  const thisMonth = entries.filter((e) => {
    const d = new Date(e.created_at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).reduce((sum, e) => sum + e.commission_amount, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-brand border-t-transparent rounded-full"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Commissions</h1>
          <p className="text-slate-500 mt-1">{entries.length} commission entries</p>
        </div>
        <button onClick={exportCsv} className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium px-4 py-2 rounded-lg transition-colors text-sm">
          Export CSV
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-sm text-slate-500">Total Pending</p>
          <p className="text-2xl font-bold text-yellow-600">${summary.total_pending.toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-sm text-slate-500">Total Collected</p>
          <p className="text-2xl font-bold text-green-600">${summary.total_collected.toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-sm text-slate-500">This Month</p>
          <p className="text-2xl font-bold text-brand">${thisMonth.toFixed(2)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <select value={filterTenant} onChange={(e) => setFilterTenant(e.target.value)} className="px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand text-sm">
          <option value="">All Tenants</option>
          {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand text-sm">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="collected">Collected</option>
        </select>
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand text-sm" placeholder="From" />
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 outline-none focus:ring-2 focus:ring-brand text-sm" placeholder="To" />
        {selected.size > 0 && (
          <button onClick={handleCollect} className="bg-success hover:bg-green-700 text-white font-medium px-4 py-2 rounded-lg transition-colors text-sm">
            Mark {selected.size} Collected
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-4 py-3 text-left">
                  <input type="checkbox" onChange={toggleAll} checked={entries.filter((e) => e.status === "pending").length > 0 && selected.size === entries.filter((e) => e.status === "pending").length} className="rounded border-slate-300" />
                </th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Tenant</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Booking ID</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Booking Amount</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Commission</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Status</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3">
                    {e.status === "pending" && (
                      <input type="checkbox" checked={selected.has(e.id)} onChange={() => toggleSelect(e.id)} className="rounded border-slate-300" />
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700">{e.tenant_name}</td>
                  <td className="px-4 py-3 text-sm text-slate-600 font-mono">#{e.booking_id}</td>
                  <td className="px-4 py-3 text-sm text-slate-700">${e.booking_amount.toFixed(2)}</td>
                  <td className="px-4 py-3 text-sm font-medium text-slate-900">${e.commission_amount.toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${e.status === "collected" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>{e.status}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-400">{new Date(e.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400 text-sm">No commission entries found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
