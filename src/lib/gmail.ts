import { google } from "googleapis";
import { extractEmail } from "@/lib/utils";

export interface ParsedThread {
  threadId: string;
  messageId: string;
  subject: string;
  snippet: string;
  fromEmail: string;
  fromName: string | null;
  toEmails: string[];
  receivedAt: Date;
  unread: boolean;
  lastFromUser: boolean;
  bodyText: string;
}

export function getGmailClient(accessToken: string) {
  const oauth2 = new google.auth.OAuth2();
  oauth2.setCredentials({ access_token: accessToken });
  return google.gmail({ version: "v1", auth: oauth2 });
}

function decodeBase64Url(data: string): string {
  try {
    return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
  } catch {
    return "";
  }
}

interface GmailPart {
  mimeType?: string | null;
  body?: { data?: string | null } | null;
  parts?: GmailPart[] | null;
}

function extractBody(payload: GmailPart | null | undefined): string {
  if (!payload) return "";
  if (payload.body?.data) return decodeBase64Url(payload.body.data);
  if (payload.parts) {
    const textPart = payload.parts.find((p) => p.mimeType === "text/plain");
    if (textPart?.body?.data) return decodeBase64Url(textPart.body.data);
    for (const part of payload.parts) {
      const body = extractBody(part);
      if (body) return body;
    }
  }
  return "";
}

export async function fetchRecentThreads(
  accessToken: string,
  meEmail: string,
  maxResults = 30,
): Promise<ParsedThread[]> {
  const gmail = getGmailClient(accessToken);

  // Inbox threads from last 7 days
  const listRes = await gmail.users.threads.list({
    userId: "me",
    q: "in:inbox newer_than:7d -category:promotions -category:social",
    maxResults,
  });

  const threads = listRes.data.threads ?? [];
  const parsed: ParsedThread[] = [];

  for (const t of threads) {
    if (!t.id) continue;
    try {
      const tRes = await gmail.users.threads.get({
        userId: "me",
        id: t.id,
        format: "full",
      });
      const messages = tRes.data.messages ?? [];
      if (messages.length === 0) continue;
      const last = messages[messages.length - 1];
      const headers = (last.payload?.headers ?? []) as { name: string; value: string }[];
      const headerMap = Object.fromEntries(
        headers.map((h) => [h.name.toLowerCase(), h.value]),
      );
      const fromParsed = extractEmail(headerMap["from"]);
      const toParsed = (headerMap["to"] ?? "")
        .split(",")
        .map((x) => extractEmail(x).email)
        .filter(Boolean);
      const subject = headerMap["subject"] ?? "(no subject)";
      const snippet = last.snippet ?? "";
      const date = headerMap["date"] ? new Date(headerMap["date"]) : new Date();
      const unread = (last.labelIds ?? []).includes("UNREAD");
      const lastFromUser = fromParsed.email === meEmail.toLowerCase();
      const body = extractBody(last.payload as GmailPart | null | undefined).slice(0, 4000);

      parsed.push({
        threadId: t.id,
        messageId: last.id ?? "",
        subject,
        snippet,
        fromEmail: fromParsed.email,
        fromName: fromParsed.name,
        toEmails: toParsed,
        receivedAt: date,
        unread,
        lastFromUser,
        bodyText: body,
      });
    } catch (err) {
      console.warn("thread fetch failed", t.id, err);
    }
  }

  return parsed;
}

/**
 * Count how often each sender has appeared in the user's mailbox in the last 6 months.
 */
export async function senderFrequency(
  accessToken: string,
): Promise<Map<string, number>> {
  const gmail = getGmailClient(accessToken);
  const res = await gmail.users.messages.list({
    userId: "me",
    q: "newer_than:180d -category:promotions -category:social",
    maxResults: 200,
  });
  const freq = new Map<string, number>();
  const ids = (res.data.messages ?? []).slice(0, 200);
  // Metadata-only to stay cheap
  await Promise.all(
    ids.map(async (m) => {
      if (!m.id) return;
      try {
        const r = await gmail.users.messages.get({
          userId: "me",
          id: m.id,
          format: "metadata",
          metadataHeaders: ["From"],
        });
        const fromHeader = r.data.payload?.headers?.find((h) => h.name === "From")?.value;
        const { email } = extractEmail(fromHeader);
        if (email) freq.set(email, (freq.get(email) ?? 0) + 1);
      } catch {
        // skip
      }
    }),
  );
  return freq;
}

export async function sendReply(
  accessToken: string,
  opts: {
    threadId: string;
    to: string;
    subject: string;
    body: string;
    inReplyTo?: string;
  },
): Promise<void> {
  const gmail = getGmailClient(accessToken);
  const subject = opts.subject.startsWith("Re:") ? opts.subject : `Re: ${opts.subject}`;
  const raw = [
    `To: ${opts.to}`,
    `Subject: ${subject}`,
    opts.inReplyTo ? `In-Reply-To: ${opts.inReplyTo}` : "",
    opts.inReplyTo ? `References: ${opts.inReplyTo}` : "",
    "Content-Type: text/plain; charset=UTF-8",
    "",
    opts.body,
  ]
    .filter(Boolean)
    .join("\r\n");
  const encoded = Buffer.from(raw)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw: encoded, threadId: opts.threadId },
  });
}
