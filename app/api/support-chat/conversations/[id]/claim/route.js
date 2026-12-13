import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { authOptions } from "@/lib/authOptions";
import { isStaffRole } from "@/lib/userRoles";

export async function POST(_request, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  if (!isStaffRole(session.user.role)) return NextResponse.json({ error: "สำหรับเจ้าหน้าที่เท่านั้น" }, { status: 403 });

  const claimed = await db.chatConversation.updateMany({
    where: { id: params.id, status: "QUEUED", assignedToId: null },
    data: { status: "ASSIGNED", assignedToId: session.user.id },
  });
  if (!claimed.count) return NextResponse.json({ error: "รายการนี้ถูกรับไปแล้ว หรือไม่อยู่ในคิว" }, { status: 409 });
  const conversation = await db.chatConversation.findUnique({ where: { id: params.id } });
  return NextResponse.json({ conversation });
}
