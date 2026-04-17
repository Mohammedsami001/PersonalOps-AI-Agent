import type { ParsedThread } from "@/lib/gmail";

const URGENT_KEYWORDS = [
  "urgent",
  "asap",
  "deadline",
  "interview",
  "offer",
  "action required",
  "please reply",
  "waiting for your",
  "time sensitive",
  "expires",
  "by eod",
  "by tomorrow",
  "overdue",
];

const LOW_KEYWORDS = [
  "newsletter",
  "unsubscribe",
  "promo",
  "sale",
  "deal",
  "digest",
  "no-reply",
  "noreply",
  "notification",
];

export interface ScoringInput {
  thread: ParsedThread;
  importantContacts: Map<string, number>; // email -> weight (1-10)
  senderFrequency: Map<string, number>; // email -> count
}

export interface ScoringResult {
  score: number; // 0-100
  category: "needs_reply" | "fyi" | "low";
  missedReply: boolean;
  reasons: string[];
}

export function scoreThread({
  thread,
  importantContacts,
  senderFrequency,
}: ScoringInput): ScoringResult {
  let score = 0;
  const reasons: string[] = [];
  const sender = thread.fromEmail.toLowerCase();
  const text = `${thread.subject} ${thread.snippet}`.toLowerCase();

  // Important contact weight
  const weight = importantContacts.get(sender);
  if (weight) {
    score += weight * 5; // up to +50
    reasons.push(`Important contact (${weight}/10)`);
  }

  // Sender frequency (proxy for relationship strength)
  const freq = senderFrequency.get(sender) ?? 0;
  if (freq >= 10) {
    score += 15;
    reasons.push("Frequent sender");
  } else if (freq >= 3) {
    score += 8;
  }

  // Urgent keywords
  if (URGENT_KEYWORDS.some((kw) => text.includes(kw))) {
    score += 20;
    reasons.push("Urgent wording");
  }

  // Low-value signals
  const hasLow = LOW_KEYWORDS.some(
    (kw) => text.includes(kw) || sender.includes(kw),
  );
  if (hasLow) {
    score -= 30;
    reasons.push("Looks like promo/newsletter");
  }

  // Unread bonus
  if (thread.unread) score += 5;

  // Missed reply: they last wrote, it's unread/unanswered, age > 6h
  const ageHours = (Date.now() - thread.receivedAt.getTime()) / 3_600_000;
  const missedReply = !thread.lastFromUser && ageHours > 6;
  if (missedReply) {
    score += 15;
    reasons.push(`Waiting ${Math.round(ageHours)}h for reply`);
  }

  // Clamp
  score = Math.max(0, Math.min(100, score));

  let category: ScoringResult["category"];
  if (score >= 55) category = "needs_reply";
  else if (score >= 25) category = "fyi";
  else category = "low";

  // Promo / newsletter override
  if (hasLow && score < 50) category = "low";

  return { score, category, missedReply, reasons };
}
