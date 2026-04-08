import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    requireAdmin(req);
    const { ids } = await req.json();

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "ids array required" }, { status: 400 });
    }

    const db = getDb();
    const placeholders = ids.map(() => "?").join(",");
    db.prepare(`UPDATE commission_log SET status = 'collected' WHERE id IN (${placeholders}) AND status = 'pending'`).run(...ids);

    return NextResponse.json({ message: `${ids.length} commission(s) marked as collected` });
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to collect commissions" }, { status: 500 });
  }
}
