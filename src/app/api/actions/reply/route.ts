import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions, getValidAccessToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { draftReply } from "@/lib/gemini";
import { sendReply } from "@/lib/gmail";

export const dynamic = "force-dynamic";

const draftSchema = z.object({ itemId: z.string() });
const sendSchema = z.object({
  itemId: z.string(),
  body: z.string().min(1),
});

// GET -> generate draft; POST -> send.
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const parsed = draftSchema.safeParse({ itemId: url.searchParams.get("itemId") });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const item = await prisma.emailItem.findFirst({
    where: { id: parsed.data.itemId, userId },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const userName = session.user?.name ?? null;
  const draft =
    item.draftReply ||
    (await draftReply({
      subject: item.subject,
      fromName: item.fromName,
      bodyText: item.snippet,
      userName,
    }));

  await prisma.emailItem.update({
    where: { id: item.id },
    data: { draftReply: draft },
  });

  return NextResponse.json({ draft, to: item.fromEmail, subject: item.subject });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  const userEmail = session?.user?.email;
  if (!userId || !userEmail) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const item = await prisma.emailItem.findFirst({
    where: { id: parsed.data.itemId, userId },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const accessToken = await getValidAccessToken(userId);
  await sendReply(accessToken, {
    threadId: item.threadId,
    to: item.fromEmail,
    subject: item.subject,
    body: parsed.data.body,
    inReplyTo: item.messageId,
  });

  await prisma.emailItem.update({
    where: { id: item.id },
    data: { status: "done", lastFromUser: true },
  });

  return NextResponse.json({ ok: true });
}
