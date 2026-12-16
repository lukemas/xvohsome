"use client";

import { useEffect, useState } from "react";
import { ErrorState, LoadingState, PageHeader, Panel, UnavailableState } from "@/components/agent/ui";
import type { N8nHealth } from "@/lib/agent/n8n/types";

type Status = {
  user: { email: string; name: string } | null;
  databaseMode: string;
};

export default function SettingsPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [storage, setStorage] = useState<string | null>(null);
  const [n8n, setN8n] = useState<N8nHealth | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [statusRes, dashRes, healthRes] = await Promise.all([
        fetch("/api/agent/auth/status"),
        fetch("/api/agent/dashboard"),
        fetch("/api/agent/automation/health"),
      ]);
      const statusBody = await statusRes.json();
      const dashBody = await dashRes.json();
      const healthBody = await healthRes.json();
      if (!statusRes.ok) throw new Error(statusBody.error || "Could not load settings.");
      if (!dashRes.ok) throw new Error(dashBody.error || "Could not load integration status.");
      if (!healthRes.ok) throw new Error(healthBody.error || "Could not load automation health.");
      setStatus(statusBody);
      setStorage(dashBody.integrations?.storage ?? "local");
      setN8n(healthBody.n8n);
    })().catch((err) => setError(err instanceof Error ? err.message : "Could not load settings."));
  }, []);

  if (error) return <ErrorState message={error} />;
  if (!status || !n8n) return <LoadingState label="Loading settings" />;

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Connection status is read from the server. Missing credentials are shown as unavailable."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <h2 className="text-sm font-medium text-[#ece8e4]">Account</h2>
          <p className="mt-2 text-sm text-[#cfc8c2]">{status.user?.name}</p>
          <p className="text-sm text-[#8f8a86]">{status.user?.email}</p>
        </Panel>
        <Panel>
          <h2 className="text-sm font-medium text-[#ece8e4]">Persistence</h2>
          <p className="mt-2 text-sm text-[#cfc8c2]">
            Database: {status.databaseMode === "postgres" ? "PostgreSQL / Supabase" : "Embedded PGlite (development)"}
          </p>
          <p className="mt-1 text-sm text-[#cfc8c2]">
            File storage: {storage === "supabase" ? "Supabase Storage" : "Local disk (development)"}
          </p>
        </Panel>
        <Panel>
          <h2 className="text-sm font-medium text-[#ece8e4]">n8n automation</h2>
          <p className="mt-2 text-sm text-[#cfc8c2]">Status: {n8n.status}</p>
          <p className="mt-1 text-sm text-[#8f8a86]">{n8n.detail}</p>
          <ul className="mt-3 space-y-1 text-xs text-[#8f8a86]">
            <li>Webhook base URL: {n8n.baseUrlPresent ? "set" : "missing"}</li>
            <li>Outbound webhook secret: {n8n.webhookSecretPresent ? "set" : "missing"}</li>
            <li>Inbound callback secret: {n8n.callbackSecretPresent ? "set" : "missing"}</li>
          </ul>
        </Panel>
        <UnavailableState
          title="OpenAI"
          detail="OpenAI keys belong in n8n credentials for strategy and content workflows. The Next.js app does not call OpenAI directly."
        />
        <UnavailableState title="Spotify" detail="Required for Phase 3 playlist discovery workflows in n8n." />
        <UnavailableState title="Meta / Instagram" detail="Required for Phase 4 publish workflows in n8n." />
        <UnavailableState title="TikTok" detail="Required for Phase 4 publish workflows in n8n." />
        <UnavailableState title="YouTube" detail="Required for Phase 4 publish workflows in n8n." />
      </div>
    </div>
  );
}
