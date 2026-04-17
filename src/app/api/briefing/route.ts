import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const items = await prisma.emailItem.findMany({
    where: {
      userId,
      OR: [
        { status: "open" },
        { status: "snoozed", snoozedUntil: { lte: now } },
      ],
    },
    orderBy: [{ importanceScore: "desc" }, { receivedAt: "desc" }],
    take: 50,
  });

  const needsReply = items
    .filter((i) => i.category === "needs_reply")
    .slice(0, 5);
  const fyi = items.filter((i) => i.category === "fyi").slice(0, 3);
  const low = items.filter((i) => i.category === "low").slice(0, 5);

  const headline =
    needsReply.length > 0
      ? `${needsReply.length} ${needsReply.length === 1 ? "email needs" : "emails need"} your reply today`
      : "You're all caught up. No pending replies.";

  return NextResponse.json({
    date: now.toISOString(),
    headline,
    needsReply,
    fyi,
    low,
  });
}
