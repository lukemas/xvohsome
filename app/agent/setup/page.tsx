"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthFrame } from "../login/page";
import { Button, Field, Input } from "@/components/agent/ui";

export default function SetupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/agent/auth/status");
      const body = await res.json();
      if (!body.setupRequired) {
        router.replace(body.authenticated ? "/agent" : "/agent/login");
        return;
      }
      setLoading(false);
    })().catch(() => setLoading(false));
  }, [router]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/agent/auth/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const body = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(body.error || "Setup failed.");
      return;
    }
    router.replace("/agent");
  }

  if (loading) {
    return <AuthFrame title="Create owner account">Checking setup…</AuthFrame>;
  }

  return (
    <AuthFrame
      title="Create owner account"
      detail="First run only. This seeds the xvohsome artist profile. Use at least 8 characters for the password."
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password">
          <Input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {error ? <p className="text-sm text-[#e2c4c8]">{error}</p> : null}
        <Button type="submit" disabled={saving}>
          {saving ? "Creating…" : "Create account"}
        </Button>
      </form>
    </AuthFrame>
  );
}
