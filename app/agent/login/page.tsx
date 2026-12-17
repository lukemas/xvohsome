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
  const [recoverAvailable, setRecoverAvailable] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [newPassword, setNewPassword] = useState("");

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
      if (typeof body.ownerEmail === "string" && body.ownerEmail) {
        setEmail(body.ownerEmail);
      }
      setRecoverAvailable(Boolean(body.recoverAvailable));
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

  async function onRecover(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/agent/auth/recover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword }),
    });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(body.error || "Could not reset the owner password.");
      return;
    }
    router.replace("/agent");
  }

  return (
    <AuthFrame
      title="Sign in"
      detail={
        recoverAvailable
          ? "An owner account already exists on this hosted app. Sign in, or set a new password with your Grok Build account."
          : "Private access to the xvohsome Marketing Agent."
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {error && !recovering ? <p className="text-sm text-[#e2c4c8]">{error}</p> : null}
        <Button type="submit" disabled={saving}>
          {saving && !recovering ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      {recoverAvailable ? (
        <div className="mt-6 border-t border-white/8 pt-4">
          {!recovering ? (
            <button
              type="button"
              className="text-sm text-[#a894b0] hover:text-[#ece8e4]"
              onClick={() => {
                setRecovering(true);
                setError(null);
              }}
            >
              Set a new owner password
            </button>
          ) : (
            <form className="space-y-4" onSubmit={onRecover}>
              <Field label="New password">
                <Input
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </Field>
              {error ? <p className="text-sm text-[#e2c4c8]">{error}</p> : null}
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save new password"}
              </Button>
            </form>
          )}
        </div>
      ) : null}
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
