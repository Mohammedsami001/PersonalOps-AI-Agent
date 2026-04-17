import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Inbox, Sparkles, ShieldCheck, Zap } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Inbox className="h-4 w-4" />
            </div>
            PersonalOps
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/login">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="container py-24 text-center">
          <div className="mx-auto max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-muted/50 px-3 py-1 text-xs">
              <Sparkles className="h-3 w-3" />
              Powered by Gemini + Gmail
            </div>
            <h1 className="text-balance text-5xl font-semibold tracking-tight md:text-6xl">
              Never miss replying to what actually matters.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-muted-foreground">
              PersonalOps is a response prioritization engine. It reads your inbox,
              extracts the signal from the noise, and tells you exactly what to
              reply to today &mdash; in 3 to 5 items or fewer.
            </p>
            <div className="mt-10 flex items-center justify-center gap-3">
              <Button size="lg" asChild>
                <Link href="/login">Connect Gmail</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="#how">See how it works</Link>
              </Button>
            </div>
          </div>
        </section>

        <section id="how" className="container pb-24">
          <div className="grid gap-6 md:grid-cols-3">
            <Feature
              icon={<Inbox className="h-5 w-5" />}
              title="Importance scoring"
              body="We weigh who you actually care about: starred contacts, frequent senders, and urgent wording."
            />
            <Feature
              icon={<Zap className="h-5 w-5" />}
              title="Missed reply detection"
              body="Spots threads where someone is waiting on you for hours or days &mdash; and surfaces them."
            />
            <Feature
              icon={<ShieldCheck className="h-5 w-5" />}
              title="Action, not noise"
              body="Reply now with an AI draft. Snooze. Mark done. Five items a day, max. That's the promise."
            />
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="container flex h-14 items-center justify-between text-xs text-muted-foreground">
          <span>PersonalOps MVP</span>
          <span>Built with Next.js + Gemini</span>
        </div>
      </footer>
    </div>
  );
}

function Feature({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-6">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
        {icon}
      </div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
