import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await prisma.userSettings.upsert({
    where: { userId },
    create: { userId, onboardingCompleted: true },
    update: { onboardingCompleted: true },
  });
  return NextResponse.json({ ok: true });
}
