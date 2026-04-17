import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelative(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString();
}

export function extractEmail(header: string | undefined | null): {
  email: string;
  name: string | null;
} {
  if (!header) return { email: "", name: null };
  const match = header.match(/^(?:"?([^"<]*?)"?\s*)?<?([^>\s]+@[^>\s]+)>?$/);
  if (!match) return { email: header.trim(), name: null };
  return {
    email: (match[2] || "").trim().toLowerCase(),
    name: match[1]?.trim() || null,
  };
}
