import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const contactSchema = z.object({
  email: z.string().email(),
  name: z.string().optional(),
  weight: z.number().min(1).max(10).default(8),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const contacts = await prisma.importantContact.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ contacts });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const contact = await prisma.importantContact.upsert({
    where: {
      userId_email: { userId, email: parsed.data.email.toLowerCase() },
    },
    create: {
      userId,
      email: parsed.data.email.toLowerCase(),
      name: parsed.data.name ?? null,
      weight: parsed.data.weight,
    },
    update: {
      name: parsed.data.name ?? undefined,
      weight: parsed.data.weight,
    },
  });
  return NextResponse.json({ contact });
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(req.url);
  const email = url.searchParams.get("email");
  if (!email) {
    return NextResponse.json({ error: "Missing email" }, { status: 400 });
  }
  await prisma.importantContact.deleteMany({
    where: { userId, email: email.toLowerCase() },
  });
  return NextResponse.json({ ok: true });
}
