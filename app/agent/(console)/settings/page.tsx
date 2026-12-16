"use client";

import { useEffect, useState } from "react";
import { ErrorState, LoadingState, PageHeader, Panel, UnavailableState } from "@/components/agent/ui";

type Status = {
  user: { email: string; name: string } | null;
  databaseMode: string;
};

export default function SettingsPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [storage, setStorage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [statusRes, dashRes] = await Promise.all([
        fetch("/api/agent/auth/status"),
        fetch("/api/agent/dashboard"),
      ]);
      const statusBody = await statusRes.json();
      const dashBody = await dashRes.json();
      if (!statusRes.ok) throw new Error(statusBody.error || "Could not load settings.");
      if (!dashRes.ok) throw new Error(dashBody.error || "Could not load integration status.");
      setStatus(statusBody);
      setStorage(dashBody.integrations?.storage ?? "local");
    })().catch((err) => setError(err instanceof Error ? err.message : "Could not load settings."));
  }, []);

  if (error) return <ErrorState message={error} />;
  if (!status) return <LoadingState label="Loading settings" />;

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
            Database: {status.databaseMode === "postgres" ? "PostgreSQL" : "Embedded PGlite (development)"}
          </p>
          <p className="mt-1 text-sm text-[#cfc8c2]">
            File storage: {storage === "supabase" ? "Supabase Storage" : "Local disk (development)"}
          </p>
        </Panel>
        <UnavailableState title="OpenAI" detail="Required for Phase 2. OPENAI_API_KEY is not used yet." />
        <UnavailableState title="Spotify" detail="Required for Phase 3 playlist discovery." />
        <UnavailableState title="Meta / Instagram" detail="Required for Phase 4 publishing." />
        <UnavailableState title="TikTok" detail="Required for Phase 4 publishing." />
        <UnavailableState title="YouTube" detail="Required for Phase 4 publishing." />
      </div>
    </div>
  );
}
