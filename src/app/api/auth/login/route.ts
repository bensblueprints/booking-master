import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { comparePassword, signToken } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json();
    if (!username || !password) {
      return NextResponse.json({ error: "Username and password required" }, { status: 400 });
    }

    const db = getDb();
    const admin = db.prepare("SELECT * FROM master_admins WHERE username = ?").get(username) as {
      id: number; username: string; password_hash: string;
    } | undefined;

    if (!admin || !comparePassword(password, admin.password_hash)) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const token = signToken({ id: admin.id, username: admin.username });
    return NextResponse.json({ token, username: admin.username });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
