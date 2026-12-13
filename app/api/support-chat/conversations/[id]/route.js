import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { authOptions } from "@/lib/authOptions";
import { isStaffRole } from "@/lib/userRoles";

export async function PATCH(_request, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  if (!isStaffRole(session.user.role)) return NextResponse.json({ error: "สำหรับเจ้าหน้าที่เท่านั้น" }, { status: 403 });
  const updated = await db.chatConversation.updateMany({
    where: { id: params.id, assignedToId: session.user.id, status: "ASSIGNED" },
    data: { status: "RESOLVED", resolvedAt: new Date() },
  });
  if (!updated.count) return NextResponse.json({ error: "ไม่พบแชตที่รับผิดชอบ" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
