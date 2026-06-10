import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const AUTH_WHITELIST = [
  "/api/wallet/login",
  "/api/wallet/verify",
  "/api/wallet/status",
  "/api/chat",
  "/api/community",
  "/api/health",
  "/api/earn",
  "/api/ws-monitor",
  "/api/gateway",
  "/api/mcp",          // H-Signal MCP Server (Agent discovery)
];

function isProtectedApi(pathname: string): boolean {
  if (!pathname.startsWith("/api/")) return false;
  return !AUTH_WHITELIST.some((p) => pathname.startsWith(p));
}

// Simple token-based auth — validates session token from Supabase
async function validateSession(token: string): Promise<boolean> {
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const admin = createClient(supabaseUrl, supabaseKey);

    const { data } = await admin
      .from("sessions")
      .select("id")
      .eq("token", token)
      .gt("expires_at", new Date().toISOString())
      .single();

    return !!data;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  if (!isProtectedApi(pathname)) {
    return NextResponse.next();
  }

  const token =
    req.cookies.get("session-token")?.value ||
    req.headers.get("authorization")?.replace("Bearer ", "");

  if (!token) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const valid = await validateSession(token);
  if (!valid) {
    return NextResponse.json({ error: "会话已过期，请重新登录" }, { status: 401 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: "/api/:path*",
};
