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
  UnavailableState,
} from "@/components/agent/ui";
import type { OutreachCampaign, OutreachMessage } from "@/lib/agent/phase3-types";
import type { ReleaseSummary } from "@/lib/agent/types";

export default function OutreachPage() {
  const [campaigns, setCampaigns] = useState<OutreachCampaign[]>([]);
  const [messages, setMessages] = useState<OutreachMessage[]>([]);
  const [releases, setReleases] = useState<ReleaseSummary[]>([]);
  const [title, setTitle] = useState("");
  const [releaseId, setReleaseId] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const selected = messages.find((item) => item.id === selectedId) || null;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [outreachRes, releasesRes] = await Promise.all([
        fetch("/api/agent/outreach"),
        fetch("/api/agent/releases"),
      ]);
      const outreachBody = await outreachRes.json();
      const releasesBody = await releasesRes.json();
      if (!outreachRes.ok) throw new Error(outreachBody.error || "Could not load outreach.");
      if (!releasesRes.ok) throw new Error(releasesBody.error || "Could not load releases.");
      setCampaigns(outreachBody.campaigns);
      setMessages(outreachBody.messages);
      setReleases(releasesBody.releases);
      if (!selectedId && outreachBody.messages[0]) setSelectedId(outreachBody.messages[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load outreach.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createCampaign(event: React.FormEvent) {
    event.preventDefault();
    setBusy("campaign");
    setError(null);
    try {
      const res = await fetch("/api/agent/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, releaseId: releaseId || null }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not create campaign.");
      setTitle("");
      setNotice("Outreach campaign created.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create campaign.");
    } finally {
      setBusy(null);
    }
  }

  async function prepareDrafts() {
    setBusy("prepare");
    setNotice(null);
    try {
      const res = await fetch("/api/agent/automation/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflowKey: "curator_outreach_preparation",
          entityType: releaseId ? "release" : undefined,
          entityId: releaseId || undefined,
          input: { releaseId: releaseId || undefined, source: "outreach_page" },
        }),
      });
      const body = await res.json();
      setNotice(body.error || `curator_outreach_preparation: ${body.execution?.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Trigger failed.");
    } finally {
      setBusy(null);
    }
  }

  async function updateMessage(id: string, patch: Record<string, unknown>) {
    setBusy(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/agent/outreach/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not update message.");
      setMessages(body.messages);
      setNotice(
        patch.status === "approved"
          ? "Draft approved. Nothing was emailed automatically."
          : "Outreach message updated.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update message.");
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <LoadingState label="Loading outreach" />;
  if (error && campaigns.length === 0 && messages.length === 0) {
    return <ErrorState message={error} onRetry={load} />;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Phase 3"
        title="Outreach"
        description="Prepare personalized pitch drafts for approval. Duplicate contact+release outreach is blocked. No auto-send."
        actions={
          <Button type="button" disabled={busy === "prepare"} onClick={() => void prepareDrafts()}>
            {busy === "prepare" ? "Starting…" : "Prepare drafts"}
          </Button>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="mb-4">
        <UnavailableState
          title="No automated email sending"
          detail="Approving a draft only marks it approved. Send outside the agent if you choose. Follow-ups can be scheduled later via n8n."
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">New outreach campaign</h2>
          <form className="space-y-3" onSubmit={createCampaign}>
            <Field label="Title">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </Field>
            <Field label="Release">
              <Select value={releaseId} onChange={(e) => setReleaseId(e.target.value)}>
                <option value="">No linked release</option>
                {releases.map((release) => (
                  <option key={release.id} value={release.id}>
                    {release.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="submit" disabled={busy === "campaign"}>
              Create campaign
            </Button>
          </form>

          <h2 className="mb-3 mt-6 text-sm font-medium text-[#ece8e4]">Campaigns</h2>
          {campaigns.length === 0 ? (
            <EmptyState title="No campaigns" detail="Create one to group drafts for a release." />
          ) : (
            <ul className="space-y-2">
              {campaigns.map((campaign) => (
                <li key={campaign.id} className="rounded-xl border border-white/8 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm text-[#ece8e4]">{campaign.title}</p>
                      <p className="text-xs text-[#8f8a86]">
                        {campaign.releaseTitle || "No release"} · {campaign.messageCount} messages
                      </p>
                    </div>
                    <StatusPill>{campaign.status}</StatusPill>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#ece8e4]">Messages</h2>
            <Link href="/agent/approvals" className="text-xs text-[#a894b0] hover:text-[#ece8e4]">
              Approvals
            </Link>
          </div>
          {messages.length === 0 ? (
            <EmptyState
              title="No outreach messages"
              detail="Prepare drafts via n8n after contacts exist, or wait for curator_outreach_preparation callbacks."
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <ul className="space-y-2">
                {messages.map((message) => (
                  <li key={message.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(message.id)}
                      className={`w-full rounded-xl border px-3 py-2 text-left ${
                        selectedId === message.id
                          ? "border-[#a894b0]/50 bg-[#8d7a98]/15"
                          : "border-white/8 hover:bg-white/4"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-[#ece8e4]">
                          {message.curatorName || message.playlistName || "Draft"}
                        </span>
                        <StatusPill>{message.status}</StatusPill>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[#8f8a86]">
                        {message.subject || message.body || "No subject"}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
              {selected ? (
                <div className="rounded-xl border border-white/8 p-3">
                  <div className="flex flex-wrap gap-2">
                    <StatusPill>{selected.status}</StatusPill>
                    {selected.contactValue ? <StatusPill>{selected.contactValue}</StatusPill> : null}
                  </div>
                  <div className="mt-3 space-y-3">
                    <Field label="Subject" hint="Editable before approval.">
                      <Input
                        defaultValue={selected.subject}
                        key={`${selected.id}-subject`}
                        onBlur={(e) => {
                          if (e.target.value !== selected.subject) {
                            void updateMessage(selected.id, { subject: e.target.value });
                          }
                        }}
                      />
                    </Field>
                    <Field label="Body">
                      <Textarea
                        defaultValue={selected.body}
                        key={`${selected.id}-body`}
                        onBlur={(e) => {
                          if (e.target.value !== selected.body) {
                            void updateMessage(selected.id, { body: e.target.value });
                          }
                        }}
                      />
                    </Field>
                  </div>
                  {selected.submissionInstructions ? (
                    <p className="mt-3 text-xs text-[#8f8a86]">{selected.submissionInstructions}</p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {selected.status === "draft_prepared" || selected.status === "ready_for_pitching" ? (
                      <Button
                        type="button"
                        disabled={busy === selected.id}
                        onClick={() => void updateMessage(selected.id, { status: "approved" })}
                      >
                        Approve draft
                      </Button>
                    ) : null}
                    {selected.status !== "rejected" && selected.status !== "cancelled" ? (
                      <Button
                        type="button"
                        variant="danger"
                        disabled={busy === selected.id}
                        onClick={() => void updateMessage(selected.id, { status: "rejected" })}
                      >
                        Reject
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
