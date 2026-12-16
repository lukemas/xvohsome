"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Panel,
  Select,
  StatusPill,
  UnavailableState,
} from "@/components/agent/ui";
import type { SocialAccount } from "@/lib/agent/phase4-types";

export default function SocialAccountsPage() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState({
    platform: "instagram",
    accountName: "",
    profileUrl: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/social");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load social accounts.");
      setAccounts(body.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load social accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveAccount(event: React.FormEvent) {
    event.preventDefault();
    setBusy("save");
    setError(null);
    try {
      const res = await fetch("/api/agent/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, status: "disconnected" }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not save account.");
      setAccounts(body.accounts);
      setForm({ platform: "instagram", accountName: "", profileUrl: "" });
      setNotice("Placeholder saved as disconnected. Connect via n8n to receive a real account id.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save account.");
    } finally {
      setBusy(null);
    }
  }

  async function connectAccount(id: string) {
    setBusy(id);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/agent/social/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "connect" }),
      });
      const body = await res.json();
      setNotice(body.error || body.note || `Connect: ${body.execution?.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connect failed.");
    } finally {
      setBusy(null);
    }
  }

  async function removeAccount(id: string) {
    setBusy(`del-${id}`);
    try {
      const res = await fetch(`/api/agent/social/${id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not delete.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <LoadingState label="Loading social accounts" />;
  if (error && accounts.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Phase 4"
        title="Social Accounts"
        description="Instagram, TikTok, YouTube, and Facebook connections. OAuth tokens stay encrypted server-side and never reach the browser. Nothing is marked connected without a real provider account id."
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="mb-4">
        <UnavailableState
          title="Platform OAuth lives in n8n"
          detail="Add a placeholder here, then run Connect. Connected status updates only after a signed n8n callback."
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Add account</h2>
          <form className="space-y-3" onSubmit={saveAccount}>
            <Field label="Platform">
              <Select
                value={form.platform}
                onChange={(e) => setForm((prev) => ({ ...prev, platform: e.target.value }))}
              >
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube</option>
                <option value="facebook">Facebook</option>
              </Select>
            </Field>
            <Field label="Display name">
              <Input
                value={form.accountName}
                onChange={(e) => setForm((prev) => ({ ...prev, accountName: e.target.value }))}
              />
            </Field>
            <Field label="Profile URL">
              <Input
                value={form.profileUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, profileUrl: e.target.value }))}
              />
            </Field>
            <Button type="submit" disabled={busy === "save"}>
              Save disconnected
            </Button>
          </form>
        </Panel>

        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Accounts</h2>
          {accounts.length === 0 ? (
            <EmptyState title="No social accounts" detail="Add a platform placeholder, then connect through n8n." />
          ) : (
            <ul className="space-y-2">
              {accounts.map((account) => (
                <li key={account.id} className="rounded-xl border border-white/8 px-3 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm text-[#ece8e4]">
                        {account.platform} · {account.accountName || "Unnamed"}
                      </p>
                      <p className="mt-1 text-xs text-[#8f8a86]">
                        {account.externalAccountId
                          ? `id ${account.externalAccountId}`
                          : "No external id yet"}
                        {account.hasToken ? " · token stored" : " · no token"}
                      </p>
                      {account.lastError ? (
                        <p className="mt-1 text-xs text-[#e2c4c8]">{account.lastError}</p>
                      ) : null}
                    </div>
                    <StatusPill>{account.status}</StatusPill>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      disabled={busy === account.id}
                      onClick={() => void connectAccount(account.id)}
                    >
                      {busy === account.id ? "Starting…" : "Connect / sync"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busy === `del-${account.id}`}
                      onClick={() => void removeAccount(account.id)}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
