import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    requireAdmin(req);
    const db = getDb();
    const url = new URL(req.url);
    const tenantId = url.searchParams.get("tenant_id");
    const status = url.searchParams.get("status");
    const dateFrom = url.searchParams.get("date_from");
    const dateTo = url.searchParams.get("date_to");

    let query = `
      SELECT cl.*, t.name as tenant_name, t.slug as tenant_slug
      FROM commission_log cl
      JOIN tenants t ON t.id = cl.tenant_id
      WHERE 1=1
    `;
    const params: unknown[] = [];

    if (tenantId) {
      query += " AND cl.tenant_id = ?";
      params.push(tenantId);
    }
    if (status) {
      query += " AND cl.status = ?";
      params.push(status);
    }
    if (dateFrom) {
      query += " AND cl.created_at >= ?";
      params.push(dateFrom);
    }
    if (dateTo) {
      query += " AND cl.created_at <= ?";
      params.push(dateTo + " 23:59:59");
    }

    query += " ORDER BY cl.created_at DESC";

    const entries = db.prepare(query).all(...params);

    // Summary stats
    const summary = db.prepare(`
      SELECT
        SUM(CASE WHEN status='pending' THEN commission_amount ELSE 0 END) as total_pending,
        SUM(CASE WHEN status='collected' THEN commission_amount ELSE 0 END) as total_collected
      FROM commission_log
    `).get() as { total_pending: number | null; total_collected: number | null };

    return NextResponse.json({
      entries,
      summary: {
        total_pending: summary.total_pending || 0,
        total_collected: summary.total_collected || 0,
      },
    });
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to list commissions" }, { status: 500 });
  }
}
