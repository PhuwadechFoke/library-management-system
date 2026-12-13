import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { authOptions } from "@/lib/authOptions";
import { isStaffRole } from "@/lib/userRoles";

async function getAccessibleConversation(id, session) {
  const conversation = await db.chatConversation.findUnique({
    where: { id },
    include: { assignedTo: { select: { username: true } } },
  });
  if (!conversation) return { error: NextResponse.json({ error: "ไม่พบห้องสนทนา" }, { status: 404 }) };
  const staff = isStaffRole(session.user.role);
  if ((staff && conversation.assignedToId !== session.user.id) || (!staff && conversation.userId !== session.user.id)) {
    return { error: NextResponse.json({ error: "ไม่มีสิทธิ์เข้าถึงห้องสนทนานี้" }, { status: 403 }) };
  }
  return { conversation };
}

export async function GET(_request, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  const access = await getAccessibleConversation(params.id, session);
  if (access.error) return access.error;

  const messages = await db.supportChatMessage.findMany({
    where: { conversationId: params.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { author: { select: { id: true, username: true, role: true } } },
  });
  if (isStaffRole(session.user.role)) {
    const latestVisibleMemberMessage = messages.find((message) => message.author?.role === "USER");
    if (latestVisibleMemberMessage) {
      await db.supportChatMessage.updateMany({
        where: {
          conversationId: params.id,
          staffReadAt: null,
          author: { is: { role: "USER" } },
          createdAt: { lte: latestVisibleMemberMessage.createdAt },
        },
        data: { staffReadAt: new Date() },
      }).catch((error) => {
        // Older production databases can still serve the chat while the read-tracking migration deploys.
        if (error?.code !== "P2022") throw error;
      });
    }
  }
  return NextResponse.json({ conversation: access.conversation, messages: messages.reverse() });
}

export async function POST(request, { params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  const access = await getAccessibleConversation(params.id, session);
  if (access.error) return access.error;
  if (access.conversation.status === "RESOLVED") return NextResponse.json({ error: "ห้องสนทนานี้ปิดแล้ว" }, { status: 409 });

  let payload;
  try { payload = await request.json(); } catch { return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 }); }
  const body = typeof payload?.body === "string" ? payload.body.trim() : "";
  if (!body || body.length > 2000) return NextResponse.json({ error: "ข้อความต้องมีความยาว 1–2,000 ตัวอักษร" }, { status: 400 });

  const recentCount = await db.supportChatMessage.count({
    where: { authorId: session.user.id, createdAt: { gte: new Date(Date.now() - 60_000) } },
  });
  if (recentCount >= 20) return NextResponse.json({ error: "ส่งข้อความถี่เกินไป กรุณารอสักครู่" }, { status: 429 });

  const message = await db.$transaction(async (tx) => {
    const active = await tx.chatConversation.updateMany({
      where: { id: params.id, status: { in: ["QUEUED", "ASSIGNED"] } },
      data: { updatedAt: new Date() },
    });
    if (!active.count) return null;
    const created = await tx.supportChatMessage.create({
      data: { conversationId: params.id, authorId: session.user.id, body },
      include: { author: { select: { id: true, username: true, role: true } } },
    });
    return created;
  });
  if (!message) return NextResponse.json({ error: "ห้องสนทนานี้ปิดแล้ว" }, { status: 409 });
  return NextResponse.json({ message }, { status: 201 });
}
