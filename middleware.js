import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import { isStaffRole } from "@/lib/userRoles";

function redirectTo(request, destination) {
  return NextResponse.redirect(new URL(destination, request.url));
}

export async function middleware(request) {
  const { pathname, search } = request.nextUrl;
  const token = await getToken({ req: request });

  if (!token) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ message: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/api/admin/")) {
    const isRoleManagement = pathname.match(/^\/api\/admin\/users\/[^/]+\/role\/?$/);
    const isAdminListing = pathname === "/api/admin/users/admin" || pathname === "/api/admin/users/admin/";
    const isBannerMutation = pathname === "/api/admin/banners" && request.method !== "GET";
    if ((isRoleManagement || isAdminListing || isBannerMutation) && token.role !== "ADMIN") {
      return NextResponse.json(
        { message: "เฉพาะผู้ดูแลระบบเท่านั้นที่จัดการสิทธิ์ได้" },
        { status: 403 }
      );
    }

    if (!isStaffRole(token.role)) {
      return NextResponse.json(
        { message: "ไม่มีสิทธิ์เข้าถึงส่วนผู้ดูแลระบบ" },
        { status: 403 }
      );
    }

    return NextResponse.next();
  }

  if (pathname.startsWith("/dashboard/") || pathname === "/dashboard") {
    if (!isStaffRole(token.role)) {
      return redirectTo(request, "/home");
    }
    if (
      token.role !== "ADMIN" &&
      (pathname === "/dashboard/admins" || pathname.startsWith("/dashboard/admins/") ||
        pathname === "/dashboard/banners" || pathname.startsWith("/dashboard/banners/"))
    ) {
      return redirectTo(request, "/dashboard");
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/onboarding/:path*",
    "/api/admin/:path*",
  ],
};
