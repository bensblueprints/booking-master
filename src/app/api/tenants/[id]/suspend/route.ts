import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin, logActivity } from "@/lib/auth";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireAdmin(req);
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const db = getDb();

    const tenant = db.prepare("SELECT * FROM tenants WHERE id = ?").get(id) as {
      id: number; name: string; slug: string; port: number; status: string;
    } | undefined;

    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const action = body.action || "suspend";

    if (action === "resume") {
      db.prepare("UPDATE tenants SET status = 'active', updated_at = datetime('now') WHERE id = ?").run(id);
      logActivity(Number(id), "resumed", `Tenant "${tenant.name}" resumed`);

      // Try to start the launchd service
      try {
        const plistName = `com.booking-${tenant.slug}.plist`;
        await execAsync(`launchctl load ~/Library/LaunchAgents/${plistName} 2>/dev/null; launchctl start com.booking-${tenant.slug} 2>/dev/null`);
      } catch {
        // Service may not exist yet
      }

      return NextResponse.json({ message: "Tenant resumed", status: "active" });
    } else {
      db.prepare("UPDATE tenants SET status = 'suspended', updated_at = datetime('now') WHERE id = ?").run(id);
      logActivity(Number(id), "suspended", `Tenant "${tenant.name}" suspended`);

      // Try to stop the launchd service
      try {
        const plistName = `com.booking-${tenant.slug}.plist`;
        await execAsync(`launchctl stop com.booking-${tenant.slug} 2>/dev/null; launchctl unload ~/Library/LaunchAgents/${plistName} 2>/dev/null`);
      } catch {
        // Service may not exist
      }

      return NextResponse.json({ message: "Tenant suspended", status: "suspended" });
    }
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Suspend error:", err);
    return NextResponse.json({ error: "Failed to update tenant status" }, { status: 500 });
  }
}
