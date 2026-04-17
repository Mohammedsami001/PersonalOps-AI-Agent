"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface Contact {
  id: string;
  email: string;
  name: string | null;
  weight: number;
}

export default function SettingsPage() {
  const { status } = useSession();
  const router = useRouter();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [weight, setWeight] = useState(8);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    fetch("/api/contacts")
      .then((r) => r.json())
      .then((d) => setContacts(d.contacts ?? []));
  }, []);

  async function add() {
    if (!email.includes("@")) {
      toast.error("Invalid email");
      return;
    }
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name: name || undefined, weight }),
    });
    if (!res.ok) return toast.error("Failed");
    const { contact } = await res.json();
    setContacts((prev) => [...prev.filter((c) => c.email !== contact.email), contact]);
    setEmail("");
    setName("");
  }

  async function remove(e: string) {
    await fetch(`/api/contacts?email=${encodeURIComponent(e)}`, { method: "DELETE" });
    setContacts((prev) => prev.filter((c) => c.email !== e));
  }

  return (
    <div className="min-h-screen bg-muted/20">
      <div className="container max-w-2xl py-10">
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to dashboard
        </Link>
        <h1 className="mt-4 text-2xl font-semibold">Settings</h1>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Important contacts</CardTitle>
            <CardDescription>
              Emails from these people will be prioritized in your daily brief.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_100px_auto]">
              <div>
                <Label>Email</Label>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label>Name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <Label>Weight</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value))}
                />
              </div>
              <div className="flex items-end">
                <Button onClick={add} className="w-full">
                  Add
                </Button>
              </div>
            </div>
            <div className="space-y-2">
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
                    <Button variant="ghost" size="icon" onClick={() => remove(c.email)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
