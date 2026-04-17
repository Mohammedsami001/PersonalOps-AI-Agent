import { GoogleGenerativeAI } from "@google/generative-ai";

function getModel() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const client = new GoogleGenerativeAI(key);
  return client.getGenerativeModel({ model: "gemini-1.5-flash" });
}

export async function summarizeThread(input: {
  subject: string;
  fromName: string | null;
  fromEmail: string;
  bodyText: string;
}): Promise<string> {
  const model = getModel();
  if (!model) {
    // Graceful fallback so the app works without Gemini configured.
    const sender = input.fromName || input.fromEmail.split("@")[0];
    return `${sender}: ${input.subject}`.slice(0, 140);
  }
  const prompt = `Summarize this email in ONE short line (max 18 words). Mention the sender's first name and what they need.

From: ${input.fromName || input.fromEmail}
Subject: ${input.subject}
Body:
${input.bodyText.slice(0, 2000)}

Summary:`;
  try {
    const res = await model.generateContent(prompt);
    return res.response.text().trim().replace(/^["']|["']$/g, "").slice(0, 200);
  } catch (err) {
    console.warn("Gemini summarize failed", err);
    return `${input.fromName || input.fromEmail}: ${input.subject}`.slice(0, 140);
  }
}

export async function draftReply(input: {
  subject: string;
  fromName: string | null;
  bodyText: string;
  userName?: string | null;
  tone?: "friendly" | "formal" | "brief";
}): Promise<string> {
  const model = getModel();
  const sender = input.fromName?.split(" ")[0] || "there";
  const me = input.userName?.split(" ")[0] || "";
  if (!model) {
    return `Hi ${sender},\n\nThanks for your message regarding "${input.subject}". I'll get back to you shortly with more details.\n\nBest,\n${me}`.trim();
  }
  const prompt = `Draft a short, polite email reply. ${
    input.tone === "formal" ? "Formal tone." : "Friendly but professional."
  } Keep it under 80 words. Sign off as "${me || "Me"}".

Original email:
From: ${input.fromName || "Unknown"}
Subject: ${input.subject}
Body:
${input.bodyText.slice(0, 2000)}

Write only the reply body (no subject line):`;
  try {
    const res = await model.generateContent(prompt);
    return res.response.text().trim();
  } catch (err) {
    console.warn("Gemini draft failed", err);
    return `Hi ${sender},\n\nThanks for your message. I'll get back to you shortly.\n\nBest,\n${me}`.trim();
  }
}
