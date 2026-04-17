import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, getValidAccessToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchRecentThreads, senderFrequency } from "@/lib/gmail";
import { scoreThread } from "@/lib/scoring";
import { summarizeThread } from "@/lib/gemini";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  const userEmail = session?.user?.email;
  if (!userId || !userEmail) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let accessToken: string;
  try {
    accessToken = await getValidAccessToken(userId);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Token error" },
      { status: 400 },
    );
  }

  const [threads, freq, importantContacts] = await Promise.all([
    fetchRecentThreads(accessToken, userEmail, 30),
    senderFrequency(accessToken),
    prisma.importantContact.findMany({ where: { userId } }),
  ]);

  const contactMap = new Map<string, number>(
    importantContacts.map((c) => [c.email.toLowerCase(), c.weight]),
  );

  let saved = 0;
  for (const t of threads) {
    const { score, category, missedReply } = scoreThread({
      thread: t,
      importantContacts: contactMap,
      senderFrequency: freq,
    });

    let summary: string | undefined;
    if (category !== "low" && score >= 40) {
      summary = await summarizeThread({
        subject: t.subject,
        fromName: t.fromName,
        fromEmail: t.fromEmail,
        bodyText: t.bodyText,
      });
    }

    const effectiveCategory =
      missedReply && category !== "low" ? "needs_reply" : category;
    await prisma.emailItem.upsert({
      where: { userId_threadId: { userId, threadId: t.threadId } },
      create: {
        userId,
        threadId: t.threadId,
        messageId: t.messageId,
        subject: t.subject,
        snippet: t.snippet.slice(0, 400),
        fromEmail: t.fromEmail,
        fromName: t.fromName,
        toEmails: t.toEmails.join(","),
        receivedAt: t.receivedAt,
        unread: t.unread,
        lastFromUser: t.lastFromUser,
        importanceScore: score,
        category: effectiveCategory,
        summary,
      },
      update: {
        subject: t.subject,
        snippet: t.snippet.slice(0, 400),
        unread: t.unread,
        lastFromUser: t.lastFromUser,
        receivedAt: t.receivedAt,
        importanceScore: score,
        category: effectiveCategory,
        summary: summary ?? undefined,
      },
    });
    saved += 1;
  }

  return NextResponse.json({ ok: true, count: saved });
}
