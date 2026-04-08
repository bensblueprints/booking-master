import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin, logActivity } from "@/lib/auth";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireAdmin(req);
    const { id } = await params;
    const db = getDb();
    const tenant = db.prepare("SELECT * FROM tenants WHERE id = ?").get(id);
    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const commissions = db.prepare(
      "SELECT SUM(CASE WHEN status='pending' THEN commission_amount ELSE 0 END) as pending, SUM(CASE WHEN status='collected' THEN commission_amount ELSE 0 END) as collected FROM commission_log WHERE tenant_id = ?"
    ).get(id) as { pending: number | null; collected: number | null };

    const activity = db.prepare(
      "SELECT * FROM tenant_activity WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 20"
    ).all(id);

    return NextResponse.json({ tenant, commissions, activity });
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to get tenant" }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireAdmin(req);
    const { id } = await params;
    const body = await req.json();
    const db = getDb();

    const existing = db.prepare("SELECT * FROM tenants WHERE id = ?").get(id) as { id: number } | undefined;
    if (!existing) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const fields: string[] = [];
    const values: unknown[] = [];

    const allowedFields = ["name", "commission_rate", "monthly_fee", "plan", "status", "notes", "domain", "stripe_account_id", "admin_username", "admin_password"];
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        fields.push(`${field} = ?`);
        values.push(body[field]);
      }
    }

    if (fields.length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    fields.push("updated_at = datetime('now')");
    values.push(id);

    db.prepare(`UPDATE tenants SET ${fields.join(", ")} WHERE id = ?`).run(...values);
    logActivity(Number(id), "updated", `Updated: ${Object.keys(body).join(", ")}`);

    const tenant = db.prepare("SELECT * FROM tenants WHERE id = ?").get(id);
    return NextResponse.json({ tenant });
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to update tenant" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireAdmin(req);
    const { id } = await params;
    const db = getDb();

    const tenant = db.prepare("SELECT * FROM tenants WHERE id = ?").get(id) as { id: number; name: string; slug: string } | undefined;
    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    db.prepare("UPDATE tenants SET status = 'suspended', updated_at = datetime('now') WHERE id = ?").run(id);
    logActivity(Number(id), "suspended", `Tenant "${tenant.name}" suspended via DELETE`);

    return NextResponse.json({ message: "Tenant suspended" });
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to suspend tenant" }, { status: 500 });
  }
}
