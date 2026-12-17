"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input } from "@/components/agent/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/agent/auth/status");
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error || "Could not check sign-in status.");
        setLoading(false);
        return;
      }
      if (body.setupRequired === true) {
        router.replace("/agent/setup");
        return;
      }
      if (body.authenticated) {
        router.replace("/agent");
        return;
      }
      setLoading(false);
    })().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Could not check sign-in status.");
      setLoading(false);
    });
  }, [router]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/agent/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(body.error || "Sign in failed.");
      return;
    }
    router.replace("/agent");
  }

  if (loading) {
    return <AuthFrame title="Sign in">Checking session…</AuthFrame>;
  }

  return (
    <AuthFrame title="Sign in" detail="Private access to the xvohsome Marketing Agent.">
      <form className="space-y-4" onSubmit={onSubmit}>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {error ? <p className="text-sm text-[#e2c4c8]">{error}</p> : null}
        <Button type="submit" disabled={saving}>
          {saving ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthFrame>
  );
}

export function AuthFrame({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#141416] px-4 text-[#d8d2cc]">
      <div className="w-full max-w-md rounded-3xl border border-white/8 bg-[#1b1b1f] p-6">
        <p className="text-[11px] uppercase tracking-[0.24em] text-[#a894b0]">xvohsome</p>
        <h1 className="mt-2 text-2xl font-semibold text-[#ece8e4]">{title}</h1>
        {detail ? <p className="mt-2 text-sm text-[#9a958f]">{detail}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
