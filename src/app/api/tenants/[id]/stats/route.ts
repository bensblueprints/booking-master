import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireAdmin(req);
    const { id } = await params;
    const db = getDb();

    const tenant = db.prepare("SELECT * FROM tenants WHERE id = ?").get(id) as {
      id: number; port: number; status: string;
    } | undefined;

    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const stats = {
      totalBookings: 0,
      totalRevenue: 0,
      productsCount: 0,
      recentBookings: [] as unknown[],
      online: false,
    };

    if (tenant.status !== "suspended") {
      try {
        const bookingsRes = await fetch(`http://localhost:${tenant.port}/api/bookings`, {
          signal: AbortSignal.timeout(5000),
        });
        if (bookingsRes.ok) {
          const data = await bookingsRes.json();
          const bookings = data.bookings || data || [];
          stats.totalBookings = Array.isArray(bookings) ? bookings.length : 0;
          stats.totalRevenue = Array.isArray(bookings)
            ? bookings.reduce((sum: number, b: { total?: number; amount?: number }) => sum + (b.total || b.amount || 0), 0)
            : 0;
          stats.recentBookings = Array.isArray(bookings) ? bookings.slice(0, 5) : [];
          stats.online = true;
        }
      } catch {
        // Tenant is offline
      }

      try {
        const productsRes = await fetch(`http://localhost:${tenant.port}/api/products`, {
          signal: AbortSignal.timeout(5000),
        });
        if (productsRes.ok) {
          const data = await productsRes.json();
          const products = data.products || data || [];
          stats.productsCount = Array.isArray(products) ? products.length : 0;
          stats.online = true;
        }
      } catch {
        // Tenant is offline
      }
    }

    return NextResponse.json(stats);
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
