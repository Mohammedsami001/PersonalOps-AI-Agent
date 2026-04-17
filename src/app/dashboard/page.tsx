"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Inbox,
  RefreshCcw,
  Reply,
  Clock,
  Check,
  Loader2,
  Settings2,
  LogOut,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import { formatRelative } from "@/lib/utils";

interface EmailItem {
  id: string;
  threadId: string;
  subject: string;
  snippet: string;
  fromEmail: string;
  fromName: string | null;
  receivedAt: string;
  importanceScore: number;
  category: "needs_reply" | "fyi" | "low";
  summary: string | null;
  status: string;
  unread: boolean;
}

interface Briefing {
  date: string;
  headline: string;
  needsReply: EmailItem[];
  fyi: EmailItem[];
  low: EmailItem[];
}

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [brief, setBrief] = useState<Briefing | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [replyItem, setReplyItem] = useState<EmailItem | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const fetchBrief = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/briefing", { cache: "no-store" });
      if (res.ok) setBrief(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") fetchBrief();
  }, [status, fetchBrief]);

  async function sync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/gmail/sync", { method: "POST" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || "Sync failed");
      } else {
        const data = await res.json();
        toast.success(`Synced ${data.count} threads`);
        await fetchBrief();
      }
    } finally {
      setSyncing(false);
    }
  }

  async function markDone(id: string) {
    await fetch("/api/actions/done", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: id }),
    });
    toast.success("Marked done");
    fetchBrief();
  }

  async function snooze(id: string, hours: number) {
    await fetch("/api/actions/snooze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: id, hours }),
    });
    toast.success(`Snoozed ${hours}h`);
    fetchBrief();
  }

  if (status === "loading" || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  const needsCount = brief?.needsReply.length ?? 0;
  const fyiCount = brief?.fyi.length ?? 0;

  return (
    <div className="min-h-screen bg-muted/20">
      <header className="border-b bg-background">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Inbox className="h-4 w-4" />
            </div>
            PersonalOps
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={sync} disabled={syncing}>
              {syncing ? (
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCcw className="mr-2 h-3.5 w-3.5" />
              )}
              Sync
            </Button>
            <Button variant="ghost" size="icon" asChild>
              <Link href="/settings">
                <Settings2 className="h-4 w-4" />
              </Link>
            </Button>
            <Avatar className="h-8 w-8">
              {session?.user?.image ? (
                <AvatarImage src={session.user.image} alt={session.user.name ?? ""} />
              ) : null}
              <AvatarFallback>
                {(session?.user?.name ?? "U").charAt(0)}
              </AvatarFallback>
            </Avatar>
            <Button variant="ghost" size="icon" onClick={() => signOut({ callbackUrl: "/" })}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container max-w-3xl py-10">
        <div className="mb-8">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            Today &mdash; {new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            {brief?.headline ?? "Your briefing is loading…"}
          </h1>
          <div className="mt-3 flex gap-2 text-sm text-muted-foreground">
            <Badge variant="secondary">{needsCount} needs reply</Badge>
            <Badge variant="muted">{fyiCount} FYI</Badge>
          </div>
        </div>

        <section className="space-y-4">
          <SectionTitle title="Needs reply" count={needsCount} />
          {needsCount === 0 && <EmptyHint text="You're caught up on replies. Nice." />}
          {brief?.needsReply.map((item) => (
            <BriefCard
              key={item.id}
              item={item}
              primary
              onReply={() => setReplyItem(item)}
              onSnooze={(h) => snooze(item.id, h)}
              onDone={() => markDone(item.id)}
            />
          ))}
        </section>

        {fyiCount > 0 && (
          <section className="mt-10 space-y-4">
            <SectionTitle title="FYI" count={fyiCount} />
            {brief?.fyi.map((item) => (
              <BriefCard
                key={item.id}
                item={item}
                onReply={() => setReplyItem(item)}
                onSnooze={(h) => snooze(item.id, h)}
                onDone={() => markDone(item.id)}
              />
            ))}
          </section>
        )}
      </main>

      <ReplyDialog
        item={replyItem}
        open={!!replyItem}
        onOpenChange={(o) => !o && setReplyItem(null)}
        onSent={() => {
          setReplyItem(null);
          fetchBrief();
        }}
      />
    </div>
  );
}

function SectionTitle({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex items-baseline justify-between">
      <h2 className="text-lg font-semibold">{title}</h2>
      <span className="text-xs text-muted-foreground">{count}</span>
    </div>
  );
}

function EmptyHint({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function BriefCard({
  item,
  primary,
  onReply,
  onSnooze,
  onDone,
}: {
  item: EmailItem;
  primary?: boolean;
  onReply: () => void;
  onSnooze: (h: number) => void;
  onDone: () => void;
}) {
  return (
    <Card className={primary ? "border-primary/20" : ""}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Mail className="h-3.5 w-3.5" />
            {item.fromName || item.fromEmail}
            <span>&middot;</span>
            {formatRelative(item.receivedAt)}
          </div>
          <Badge variant={primary ? "default" : "muted"}>
            {Math.round(item.importanceScore)}
          </Badge>
        </div>
        <CardTitle className="mt-2 text-base leading-snug">
          {item.subject}
        </CardTitle>
        {item.summary && (
          <CardDescription className="pt-1 leading-relaxed text-foreground/80">
            {item.summary}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button size="sm" onClick={onReply}>
          <Reply className="mr-1.5 h-3.5 w-3.5" />
          Reply now
        </Button>
        <Button size="sm" variant="outline" onClick={() => onSnooze(4)}>
          <Clock className="mr-1.5 h-3.5 w-3.5" />
          Snooze 4h
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          <Check className="mr-1.5 h-3.5 w-3.5" />
          Mark done
        </Button>
      </CardContent>
    </Card>
  );
}

function ReplyDialog({
  item,
  open,
  onOpenChange,
  onSent,
}: {
  item: EmailItem | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSent: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!item) return;
    setDraft("");
    setLoading(true);
    fetch(`/api/actions/reply?itemId=${item.id}`)
      .then((r) => r.json())
      .then((d) => setDraft(d.draft ?? ""))
      .catch(() => toast.error("Couldn't generate draft"))
      .finally(() => setLoading(false));
  }, [item]);

  async function send() {
    if (!item) return;
    setSending(true);
    try {
      const res = await fetch("/api/actions/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id, body: draft }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || "Send failed");
        return;
      }
      toast.success("Reply sent");
      onSent();
    } finally {
      setSending(false);
    }
  }

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reply to {item.fromName || item.fromEmail}</DialogTitle>
          <DialogDescription>
            {item.subject} &mdash; AI-drafted, edit before sending.
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : (
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={10}
            className="font-mono text-sm"
          />
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={sending}>
            Cancel
          </Button>
          <Button onClick={send} disabled={sending || loading || !draft.trim()}>
            {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Send reply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
