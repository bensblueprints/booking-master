import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdmin, comparePassword, hashPassword } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const admin = requireAdmin(req);
    const { current_password, new_password } = await req.json();

    if (!current_password || !new_password) {
      return NextResponse.json({ error: "Current and new password required" }, { status: 400 });
    }

    if (new_password.length < 6) {
      return NextResponse.json({ error: "New password must be at least 6 characters" }, { status: 400 });
    }

    const db = getDb();
    const row = db.prepare("SELECT * FROM master_admins WHERE id = ?").get(admin.id) as {
      id: number; password_hash: string;
    } | undefined;

    if (!row || !comparePassword(current_password, row.password_hash)) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 });
    }

    db.prepare("UPDATE master_admins SET password_hash = ? WHERE id = ?").run(hashPassword(new_password), admin.id);

    return NextResponse.json({ message: "Password changed successfully" });
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to change password" }, { status: 500 });
  }
}
