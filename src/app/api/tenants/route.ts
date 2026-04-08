import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin, logActivity } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    requireAdmin(req);
    const db = getDb();
    const tenants = db.prepare("SELECT * FROM tenants ORDER BY created_at DESC").all();
    return NextResponse.json({ tenants });
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("List tenants error:", err);
    return NextResponse.json({ error: "Failed to list tenants" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    requireAdmin(req);
    const body = await req.json();
    const { name, slug, commission_rate, monthly_fee, plan, admin_username, admin_password } = body;

    if (!name || !slug) {
      return NextResponse.json({ error: "Name and slug are required" }, { status: 400 });
    }

    const db = getDb();

    // Check slug uniqueness
    const existing = db.prepare("SELECT id FROM tenants WHERE slug = ?").get(slug);
    if (existing) {
      return NextResponse.json({ error: "Slug already in use" }, { status: 409 });
    }

    // Auto-assign next available port starting at 3200
    const maxPort = db.prepare("SELECT MAX(port) as max_port FROM tenants").get() as { max_port: number | null };
    const nextPort = maxPort.max_port ? maxPort.max_port + 1 : 3200;

    const result = db.prepare(`
      INSERT INTO tenants (name, slug, port, commission_rate, monthly_fee, plan, admin_username, admin_password, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `).run(
      name,
      slug,
      nextPort,
      commission_rate ?? 10,
      monthly_fee ?? 0,
      plan ?? "standard",
      admin_username ?? "admin",
      admin_password ?? "admin123"
    );

    const tenant = db.prepare("SELECT * FROM tenants WHERE id = ?").get(result.lastInsertRowid);
    logActivity(Number(result.lastInsertRowid), "created", `Tenant "${name}" created on port ${nextPort}`);

    return NextResponse.json({ tenant, message: "Tenant created with status 'pending'. Use the add-booking skill to complete setup." }, { status: 201 });
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Create tenant error:", err);
    return NextResponse.json({ error: "Failed to create tenant" }, { status: 500 });
  }
}
