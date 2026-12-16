"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Panel,
  StatusPill,
  Textarea,
  UnavailableState,
} from "@/components/agent/ui";
import type { CampaignDetail, ContentItem } from "@/lib/agent/phase2-types";

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [content, setContent] = useState<ContentItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/agent/campaigns/${params.id}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load campaign.");
      setCampaign(body.campaign);
      setContent(body.content || []);
      setNotes(body.campaign.notes || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load campaign.");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveNotes() {
    setBusy("notes");
    setError(null);
    try {
      const res = await fetch(`/api/agent/campaigns/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not save notes.");
      setCampaign(body.campaign);
      setNotice("Notes saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save notes.");
    } finally {
      setBusy(null);
    }
  }

  async function triggerWorkflow(workflowKey: string) {
    setBusy(workflowKey);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/agent/automation/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflowKey,
          entityType: "campaign",
          entityId: params.id,
          input: {
            campaignId: params.id,
            releaseId: campaign?.releaseId,
          },
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setNotice(body.error || "Trigger did not complete.");
      } else {
        setNotice(`Workflow ${workflowKey}: ${body.execution?.status}.`);
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Trigger failed.");
    } finally {
      setBusy(null);
    }
  }

  async function removeCampaign() {
    if (!confirm("Delete this campaign?")) return;
    const res = await fetch(`/api/agent/campaigns/${params.id}`, { method: "DELETE" });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error || "Could not delete campaign.");
      return;
    }
    router.push("/agent/campaigns");
  }

  if (loading) return <LoadingState label="Loading campaign" />;
  if (error && !campaign) return <ErrorState message={error} onRetry={load} />;
  if (!campaign) return <ErrorState message="Campaign not found." />;

  return (
    <div>
      <PageHeader
        eyebrow="Campaign"
        title={campaign.title}
        description={campaign.objective || "No objective yet."}
        actions={
          <>
            <Button
              type="button"
              disabled={busy === "ai_marketing_strategy"}
              onClick={() => void triggerWorkflow("ai_marketing_strategy")}
            >
              {busy === "ai_marketing_strategy" ? "Starting…" : "Generate strategy"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy === "generate_social_content"}
              onClick={() => void triggerWorkflow("generate_social_content")}
            >
              {busy === "generate_social_content" ? "Starting…" : "Generate content"}
            </Button>
            <Button type="button" variant="danger" onClick={removeCampaign}>
              Delete
            </Button>
          </>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="mb-4 flex flex-wrap gap-2">
        <StatusPill>{campaign.status}</StatusPill>
        <StatusPill>approval: {campaign.approvalStatus}</StatusPill>
        {campaign.releaseTitle ? (
          <Link href={`/agent/releases/${campaign.releaseId}`} className="text-sm text-[#a894b0] hover:text-[#ece8e4]">
            Release: {campaign.releaseTitle}
          </Link>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Strategy</h2>
          {campaign.strategySummary ? (
            <p className="whitespace-pre-wrap text-sm leading-6 text-[#d8d2cc]">{campaign.strategySummary}</p>
          ) : (
            <EmptyState
              title="No strategy draft yet"
              detail="Trigger AI marketing strategy when n8n + OpenAI (in n8n) are configured. Drafts require approval."
            />
          )}
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-[0.14em] text-[#8f8a86]">Audience</dt>
              <dd className="mt-1 text-[#cfc8c2]">{campaign.audience || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-[0.14em] text-[#8f8a86]">Posting frequency</dt>
              <dd className="mt-1 text-[#cfc8c2]">{campaign.postingFrequency || "—"}</dd>
            </div>
          </dl>
        </Panel>

        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Notes</h2>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          <Button className="mt-3" type="button" disabled={busy === "notes"} onClick={() => void saveNotes()}>
            {busy === "notes" ? "Saving…" : "Save notes"}
          </Button>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Tasks</h2>
          {campaign.tasks.length === 0 ? (
            <EmptyState title="No tasks" detail="n8n can attach campaign tasks when it returns a strategy draft." />
          ) : (
            <ul className="space-y-2">
              {campaign.tasks.map((task) => (
                <li key={task.id} className="rounded-xl border border-white/8 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-[#ece8e4]">{task.title}</p>
                    <StatusPill>{task.status}</StatusPill>
                  </div>
                  {task.description ? <p className="mt-1 text-xs text-[#8f8a86]">{task.description}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#ece8e4]">Linked content</h2>
            <Link href="/agent/content" className="text-xs text-[#a894b0] hover:text-[#ece8e4]">
              Content Studio
            </Link>
          </div>
          {content.length === 0 ? (
            <EmptyState title="No content yet" detail="Generate social content after a strategy is approved, or add drafts in Content Studio." />
          ) : (
            <ul className="space-y-2">
              {content.map((item) => (
                <li key={item.id} className="rounded-xl border border-white/8 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-[#ece8e4]">
                      {item.platform} · {item.contentType}
                    </p>
                    <StatusPill>{item.status}</StatusPill>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[#8f8a86]">{item.caption || item.title || "Untitled"}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4">
        <UnavailableState
          title="Publishing"
          detail="Approving content does not publish it. Instagram, TikTok, and YouTube publishing arrive in a later increment."
        />
      </div>
    </div>
  );
}
