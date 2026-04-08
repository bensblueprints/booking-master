"use client";
import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import Link from "next/link";

interface Tenant {
  id: number;
  name: string;
  slug: string;
  port: number;
  status: string;
  plan: string;
  commission_rate: number;
  monthly_fee: number;
  created_at: string;
}

interface Activity {
  id: number;
  tenant_id: number;
  action: string;
  details: string;
  created_at: string;
}

export default function DashboardPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [commissionSummary, setCommissionSummary] = useState({ total_pending: 0, total_collected: 0 });
  const [activity, setActivity] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [tenantsRes, commissionsRes] = await Promise.all([
          fetchWithAuth("/api/tenants"),
          fetchWithAuth("/api/commissions"),
        ]);
        if (tenantsRes.ok) {
          const data = await tenantsRes.json();
          setTenants(data.tenants || []);
          // Collect recent activity from all tenants
          const allActivity: Activity[] = [];
          for (const t of (data.tenants || []).slice(0, 5)) {
            try {
              const detailRes = await fetchWithAuth(`/api/tenants/${t.id}`);
              if (detailRes.ok) {
                const detail = await detailRes.json();
                allActivity.push(...(detail.activity || []));
              }
            } catch { /* skip */ }
          }
          allActivity.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          setActivity(allActivity.slice(0, 10));
        }
        if (commissionsRes.ok) {
          const data = await commissionsRes.json();
          setCommissionSummary(data.summary || { total_pending: 0, total_collected: 0 });
        }
      } catch { /* skip */ }
      setLoading(false);
    }
    load();
  }, []);

  const activeTenants = tenants.filter((t) => t.status === "active").length;
  const suspendedTenants = tenants.filter((t) => t.status === "suspended").length;
  const pendingTenants = tenants.filter((t) => t.status === "pending").length;
  const monthlyRevenue = tenants.filter((t) => t.status === "active").reduce((sum, t) => sum + t.monthly_fee, 0);

  const statCards = [
    { label: "Total Tenants", value: tenants.length, sub: `${activeTenants} active, ${suspendedTenants} suspended, ${pendingTenants} pending`, color: "bg-brand" },
    { label: "Commission Pending", value: `$${commissionSummary.total_pending.toFixed(2)}`, sub: "Awaiting collection", color: "bg-warning" },
    { label: "Commission Collected", value: `$${commissionSummary.total_collected.toFixed(2)}`, sub: "Total collected", color: "bg-success" },
    { label: "Monthly Fee Revenue", value: `$${monthlyRevenue.toFixed(2)}`, sub: "From active tenants", color: "bg-brand-light" },
  ];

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
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-slate-500 mt-1">Overview of your booking SaaS platform</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map((card) => (
          <div key={card.label} className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-slate-500">{card.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{card.value}</p>
                <p className="text-xs text-slate-400 mt-1">{card.sub}</p>
              </div>
              <div className={`w-10 h-10 ${card.color} rounded-lg flex items-center justify-center`}>
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Tenants */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Recent Tenants</h2>
            <Link href="/admin/tenants" className="text-sm text-brand hover:text-brand-dark font-medium">View all</Link>
          </div>
          {tenants.length === 0 ? (
            <p className="text-slate-400 text-sm">No tenants yet</p>
          ) : (
            <div className="space-y-3">
              {tenants.slice(0, 5).map((t) => (
                <Link key={t.id} href={`/admin/tenants/${t.id}`} className="flex items-center justify-between py-2 hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{t.name}</p>
                    <p className="text-xs text-slate-400">Port {t.port} &middot; {t.plan}</p>
                  </div>
                  <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                    t.status === "active" ? "bg-green-100 text-green-700" :
                    t.status === "suspended" ? "bg-red-100 text-red-700" :
                    "bg-yellow-100 text-yellow-700"
                  }`}>
                    {t.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Recent Activity</h2>
          {activity.length === 0 ? (
            <p className="text-slate-400 text-sm">No activity yet</p>
          ) : (
            <div className="space-y-3">
              {activity.map((a) => (
                <div key={a.id} className="flex items-start gap-3 py-2">
                  <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                    a.action === "created" ? "bg-brand" :
                    a.action === "suspended" ? "bg-danger" :
                    a.action === "resumed" ? "bg-success" :
                    "bg-slate-400"
                  }`} />
                  <div className="flex-1 min-w-0">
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
  );
}
