"use client";

import Link from "next/link";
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
  Textarea,
} from "@/components/agent/ui";
import type { CampaignSummary } from "@/lib/agent/phase2-types";
import type { ReleaseSummary } from "@/lib/agent/types";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [releases, setReleases] = useState<ReleaseSummary[]>([]);
  const [title, setTitle] = useState("");
  const [objective, setObjective] = useState("");
  const [releaseId, setReleaseId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [campaignsRes, releasesRes] = await Promise.all([
        fetch("/api/agent/campaigns"),
        fetch("/api/agent/releases"),
      ]);
      const campaignsBody = await campaignsRes.json();
      const releasesBody = await releasesRes.json();
      if (!campaignsRes.ok) throw new Error(campaignsBody.error || "Could not load campaigns.");
      if (!releasesRes.ok) throw new Error(releasesBody.error || "Could not load releases.");
      setCampaigns(campaignsBody.campaigns);
      setReleases(releasesBody.releases);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load campaigns.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createCampaign(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/agent/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          objective,
          releaseId: releaseId || null,
          status: "draft",
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not create campaign.");
      setTitle("");
      setObjective("");
      setReleaseId("");
      setNotice("Campaign created.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create campaign.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading campaigns" />;
  if (error && campaigns.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Phase 2"
        title="Campaigns"
        description="Release marketing campaigns. Strategy drafts come from n8n (OpenAI inside n8n only). Nothing is published from this page."
        actions={
          <Button type="button" variant="ghost" onClick={() => void load()}>
            Refresh
          </Button>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">New campaign</h2>
          <form className="space-y-3" onSubmit={createCampaign}>
            <Field label="Title">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
            </Field>
            <Field label="Release" hint="Optional link to a release.">
              <Select value={releaseId} onChange={(e) => setReleaseId(e.target.value)}>
                <option value="">No linked release</option>
                {releases.map((release) => (
                  <option key={release.id} value={release.id}>
                    {release.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Objective">
              <Textarea value={objective} onChange={(e) => setObjective(e.target.value)} />
            </Field>
            <Button type="submit" disabled={busy}>
              {busy ? "Creating…" : "Create campaign"}
            </Button>
          </form>
        </Panel>

        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Workspace campaigns</h2>
          {campaigns.length === 0 ? (
            <EmptyState
              title="No campaigns yet"
              detail="Create one manually, or start a campaign from a release detail page via n8n."
            />
          ) : (
            <ul className="space-y-2">
              {campaigns.map((campaign) => (
                <li key={campaign.id}>
                  <Link
                    href={`/agent/campaigns/${campaign.id}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/8 px-3 py-3 hover:bg-white/4"
                  >
                    <div>
                      <p className="text-sm text-[#ece8e4]">{campaign.title}</p>
                      <p className="mt-1 text-xs text-[#8f8a86]">
                        {campaign.releaseTitle || "No release"} · {campaign.taskCount} tasks ·{" "}
                        {campaign.contentCount} content
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusPill>{campaign.status}</StatusPill>
                      <StatusPill>{campaign.approvalStatus}</StatusPill>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
