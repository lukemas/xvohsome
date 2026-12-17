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
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error || "Could not check whether setup is needed.");
        setLoading(false);
        return;
      }
      if (body.setupRequired === true) {
        setLoading(false);
        return;
      }
      if (body.setupRequired === false) {
        router.replace(body.authenticated ? "/agent" : "/agent/login?setup=complete");
        return;
      }
      setError("Could not check whether setup is needed.");
      setLoading(false);
    })().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Could not check whether setup is needed.");
      setLoading(false);
    });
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
    const body = await res.json().catch(() => ({}));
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

  if (error && !name && !email && !password) {
    return (
      <AuthFrame title="Create owner account" detail="First run only.">
        <p className="text-sm text-[#e2c4c8]">{error}</p>
        <p className="mt-4 text-sm text-[#9a958f]">
          Refresh this page. If it keeps failing, the hosted database may not be ready yet.
        </p>
      </AuthFrame>
    );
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
