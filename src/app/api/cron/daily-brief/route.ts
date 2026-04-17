import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getValidAccessToken } from "@/lib/auth";
import { fetchRecentThreads, senderFrequency } from "@/lib/gmail";
import { scoreThread } from "@/lib/scoring";
import { summarizeThread } from "@/lib/gemini";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Nightly/morning job. Protect with x-cron-secret header.
 * Iterates every user with onboarding complete, syncs their inbox,
 * and stores a Briefing record.
 */
export async function POST() {
  const hdrs = headers();
  if (hdrs.get("x-cron-secret") !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    where: { settings: { onboardingCompleted: true } },
    select: { id: true, email: true },
  });

  const results: Array<{ userId: string; ok: boolean; count?: number; error?: string }> = [];

  for (const user of users) {
    try {
      const accessToken = await getValidAccessToken(user.id);
      const [threads, freq, importantContacts] = await Promise.all([
        fetchRecentThreads(accessToken, user.email, 30),
        senderFrequency(accessToken),
        prisma.importantContact.findMany({ where: { userId: user.id } }),
      ]);
      const contactMap = new Map<string, number>(
        importantContacts.map((c) => [c.email.toLowerCase(), c.weight]),
      );
      const topItemIds: string[] = [];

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
        const row = await prisma.emailItem.upsert({
          where: { userId_threadId: { userId: user.id, threadId: t.threadId } },
          create: {
            userId: user.id,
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
            importanceScore: score,
            category: effectiveCategory,
            summary: summary ?? undefined,
            unread: t.unread,
            lastFromUser: t.lastFromUser,
          },
        });
        if (effectiveCategory === "needs_reply") topItemIds.push(row.id);
      }

      const forDate = new Date();
      forDate.setHours(0, 0, 0, 0);
      await prisma.briefing.create({
        data: {
          userId: user.id,
          forDate,
          summary:
            topItemIds.length > 0
              ? `${topItemIds.length} ${topItemIds.length === 1 ? "thread needs" : "threads need"} your reply.`
              : "You're all caught up.",
          itemIds: topItemIds.slice(0, 5).join(","),
        },
      });

      results.push({ userId: user.id, ok: true, count: threads.length });
    } catch (err) {
      results.push({
        userId: user.id,
        ok: false,
        error: err instanceof Error ? err.message : "unknown",
      });
    }
  }

  return NextResponse.json({ ok: true, results });
}
