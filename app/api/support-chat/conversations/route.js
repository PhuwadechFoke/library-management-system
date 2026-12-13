import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { authOptions } from "@/lib/authOptions";
import { isStaffRole } from "@/lib/userRoles";
import { getSupportHoursLabel, getSupportHoursStatus } from "@/lib/supportChatHours";

const conversationInclude = {
  user: { select: { id: true, username: true, userProfile: { select: { fullName: true, profileImage: true } } } },
  assignedTo: { select: { id: true, username: true } },
  messages: { take: 1, orderBy: { createdAt: "desc" }, select: { body: true, createdAt: true, authorId: true } },
};

export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });

  try {
  if (isStaffRole(session.user.role)) {
    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get("cursor");
    const [queued, assignedToMe, queuedCount, assignedCount, unreadCount] = await Promise.all([
      db.chatConversation.findMany({
        where: { status: "QUEUED" },
        include: conversationInclude,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        take: 51,
      }),
      db.chatConversation.findMany({
        where: { status: "ASSIGNED", assignedToId: session.user.id },
        include: conversationInclude,
        orderBy: { updatedAt: "desc" },
        take: 50,
      }),
      db.chatConversation.count({ where: { status: "QUEUED" } }),
      db.chatConversation.count({ where: { status: "ASSIGNED", assignedToId: session.user.id } }),
      db.supportChatMessage.count({
        where: {
          staffReadAt: null,
          author: { is: { role: "USER" } },
          conversation: { is: { status: "ASSIGNED", assignedToId: session.user.id } },
        },
      }).catch((error) => {
        // Keep the inbox usable during a rolling deployment before the DB migration lands.
        if (error?.code === "P2022") return 0;
        throw error;
      }),
    ]);
    const hasMore = queued.length > 50;
    const queuePage = hasMore ? queued.slice(0, 50) : queued;
    return NextResponse.json({
      conversations: [...assignedToMe, ...queuePage],
      queuedCount,
      assignedCount,
      unreadCount,
      nextCursor: hasMore ? queuePage.at(-1)?.id : null,
    });
  }

  const conversation = await db.chatConversation.findFirst({
    where: { userId: session.user.id },
    include: {
      assignedTo: { select: { username: true } },
      messages: {
        take: 100,
        orderBy: { createdAt: "desc" },
        include: { author: { select: { id: true, username: true, role: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({
    conversation: conversation ? { ...conversation, messages: undefined } : null,
    messages: conversation?.messages?.reverse() || [],
    hours: { ...getSupportHoursStatus(), label: getSupportHoursLabel() },
  });
  } catch (error) {
    console.error("Unable to load support chat", error);
    return NextResponse.json({ error: "ระบบแชตยังไม่พร้อมใช้งาน กรุณาติดต่อผู้ดูแลระบบ" }, { status: 503 });
  }
}

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  if (isStaffRole(session.user.role)) return NextResponse.json({ error: "เจ้าหน้าที่ไม่สามารถเปิดแชตในฐานะสมาชิกได้" }, { status: 403 });

  const activeWhere = { userId: session.user.id, status: { in: ["QUEUED", "ASSIGNED"] } };
  try {
    const existing = await db.chatConversation.findFirst({ where: activeWhere });
    if (existing) return NextResponse.json({ conversation: existing });
    const hours = getSupportHoursStatus();
    const conversation = await db.chatConversation.create({
      data: {
        userId: session.user.id,
        ...(!hours.isOpen ? {
          messages: {
            create: {
              isSystem: true,
              body: `ขณะนี้อยู่นอกเวลาทำการ (${getSupportHoursLabel()}) ฝากคำถามไว้ได้ บรรณารักษ์จะตอบกลับเมื่อเปิดทำการ`,
            },
          },
        } : {}),
      },
    });
    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error) {
    // A partial unique index ensures concurrent tabs still create only one active chat.
    if (error?.code === "P2002") {
      const conversation = await db.chatConversation.findFirst({ where: activeWhere });
      if (conversation) return NextResponse.json({ conversation });
    }
    console.error("Unable to create support conversation", error);
    return NextResponse.json({ error: "เปิดแชตไม่สำเร็จ กรุณาลองใหม่" }, { status: 500 });
  }
}
