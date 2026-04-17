import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const schema = z.object({
  itemId: z.string(),
  hours: z.number().min(1).max(72).default(4),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const until = new Date(Date.now() + parsed.data.hours * 3_600_000);
  await prisma.emailItem.updateMany({
    where: { id: parsed.data.itemId, userId },
    data: { status: "snoozed", snoozedUntil: until },
  });
  return NextResponse.json({ ok: true, snoozedUntil: until });
}
