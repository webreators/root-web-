import { NextRequest, NextResponse } from "next/server";
import { adminUser } from "@/lib/admin";

export function middleware(req: NextRequest) {
  if (adminUser(req.headers.get("authorization"))) return NextResponse.next();
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Root Web admin"' },
  });
}

export const config = { matcher: ["/admin/:path*"] };
