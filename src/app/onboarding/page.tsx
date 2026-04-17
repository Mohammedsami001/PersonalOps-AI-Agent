"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Trash2, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Contact {
  id: string;
  email: string;
  name: string | null;
  weight: number;
}

export default function OnboardingPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [weight, setWeight] = useState(8);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    fetch("/api/contacts")
      .then((r) => r.json())
      .then((d) => setContacts(d.contacts ?? []))
      .catch(() => {});
  }, []);

  async function addContact() {
    if (!email.includes("@")) {
      toast.error("Enter a valid email");
      return;
    }
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name: name || undefined, weight }),
    });
    if (!res.ok) {
      toast.error("Couldn't add contact");
      return;
    }
    const { contact } = await res.json();
    setContacts((prev) => {
      const filtered = prev.filter((c) => c.email !== contact.email);
      return [...filtered, contact];
    });
    setEmail("");
    setName("");
  }

  async function removeContact(contactEmail: string) {
    await fetch(`/api/contacts?email=${encodeURIComponent(contactEmail)}`, {
      method: "DELETE",
    });
    setContacts((prev) => prev.filter((c) => c.email !== contactEmail));
  }

  async function finish() {
    setSyncing(true);
    try {
      await fetch("/api/onboarding/complete", { method: "POST" });
      const syncRes = await fetch("/api/gmail/sync", { method: "POST" });
      if (!syncRes.ok) {
        const err = await syncRes.json().catch(() => ({}));
        toast.error(err.error || "Gmail sync failed. You can retry from the dashboard.");
      }
      router.push("/dashboard");
    } finally {
      setSyncing(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/20">
      <div className="container max-w-2xl py-12">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Set up PersonalOps</h1>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            Step {step} of 3
          </div>
        </div>

        <div className="mb-6 flex gap-2">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1.5 flex-1 rounded-full ${
                step >= (n as 1 | 2 | 3) ? "bg-primary" : "bg-muted"
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Gmail connected</CardTitle>
              <CardDescription>
                We&apos;ll read your inbox to score emails and detect missed replies.
                Nothing is sent without your confirmation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg border bg-background p-4">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <div>
                  <div className="font-medium">{session?.user?.email}</div>
                  <div className="text-xs text-muted-foreground">
                    Gmail read, send, and modify scopes granted.
                  </div>
                </div>
              </div>
              <Button onClick={() => setStep(2)} className="w-full">
                Continue
              </Button>
            </CardContent>
          </Card>
        )}

        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Who matters most to you?</CardTitle>
              <CardDescription>
                Add 5&ndash;10 people whose emails should always rise to the top.
                You can edit this later.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_100px_auto]">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    placeholder="rahul@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="name">Name (optional)</Label>
                  <Input
                    id="name"
                    placeholder="Rahul"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="weight">Weight</Label>
                  <Input
                    id="weight"
                    type="number"
                    min={1}
                    max={10}
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                  />
                </div>
                <div className="flex items-end">
                  <Button onClick={addContact} className="w-full">
                    Add
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                {contacts.length === 0 && (
                  <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                    No contacts yet. Add your close coworkers, recruiters, and key
                    clients above.
                  </div>
                )}
                {contacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-lg border bg-background p-3"
                  >
                    <div>
                      <div className="font-medium">{c.name || c.email}</div>
                      <div className="text-xs text-muted-foreground">{c.email}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">weight {c.weight}</Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeContact(c.email)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button onClick={() => setStep(3)}>
                  Continue {contacts.length > 0 ? `(${contacts.length})` : "without contacts"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 3 && (
          <Card>
            <CardHeader>
              <CardTitle>You&apos;re ready</CardTitle>
              <CardDescription>
                We&apos;ll pull your recent Gmail threads, score them, and build your
                first briefing. This usually takes 15&ndash;30 seconds.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Gmail connected
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {contacts.length} important contact{contacts.length === 1 ? "" : "s"}
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  AI scoring + summarization enabled
                </li>
              </ul>
              <Button onClick={finish} disabled={syncing} className="w-full" size="lg">
                {syncing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Building your first briefing&hellip;
                  </>
                ) : (
                  "Go to my dashboard"
                )}
              </Button>
              <Button variant="ghost" onClick={() => setStep(2)} disabled={syncing}>
                Back
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
