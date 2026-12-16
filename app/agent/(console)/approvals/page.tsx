"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  Panel,
  StatusPill,
  Textarea,
  UnavailableState,
} from "@/components/agent/ui";
import type { ApprovalRequest } from "@/lib/agent/phase2-types";

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = filter === "pending" ? "?status=pending" : "";
      const res = await fetch(`/api/agent/approvals${query}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load approvals.");
      setApprovals(body.approvals);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load approvals.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(id: string, decision: "approved" | "rejected") {
    setBusyId(id);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/agent/approvals/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          notes: notes[id] || "",
          triggerNext: true,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not decide approval.");
      const parts = [
        `Marked ${decision}.`,
        body.note,
        body.nextExecution ? `Next workflow: ${body.nextExecution.workflowKey} (${body.nextExecution.status}).` : null,
        body.nextError || null,
      ].filter(Boolean);
      setNotice(parts.join(" "));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not decide approval.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <LoadingState label="Loading approvals" />;
  if (error && approvals.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Hybrid review"
        title="Approvals"
        description="Review strategy and content drafts before anything moves further. Approving content never invents a publish — queue from Calendar/Content after approval."
        actions={
          <>
            <Button
              type="button"
              variant={filter === "pending" ? "primary" : "ghost"}
              onClick={() => setFilter("pending")}
            >
              Pending
            </Button>
            <Button
              type="button"
              variant={filter === "all" ? "primary" : "ghost"}
              onClick={() => setFilter("all")}
            >
              All
            </Button>
          </>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="mb-4">
        <UnavailableState
          title="Publishing stays offline"
          detail="Campaign approval can start generate_social_content in n8n when configured. Content approval only marks drafts approved."
        />
      </div>

      <Panel>
        {approvals.length === 0 ? (
          <EmptyState
            title={filter === "pending" ? "No pending approvals" : "No approval history"}
            detail="AI strategy/content workflows create requests here when n8n returns drafts for review."
          />
        ) : (
          <ul className="space-y-4">
            {approvals.map((item) => (
              <li key={item.id} className="rounded-xl border border-white/8 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-[#ece8e4]">{item.title}</p>
                    <p className="mt-1 text-xs text-[#8f8a86]">
                      {item.entityType}
                      {item.entityId ? ` · ${item.entityId.slice(0, 8)}…` : ""} ·{" "}
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <StatusPill>{item.status}</StatusPill>
                </div>
                {item.summary ? (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#d8d2cc]">{item.summary}</p>
                ) : null}
                {item.entityType === "campaign" && item.entityId ? (
                  <Link
                    href={`/agent/campaigns/${item.entityId}`}
                    className="mt-2 inline-block text-xs text-[#a894b0] hover:text-[#ece8e4]"
                  >
                    Open campaign
                  </Link>
                ) : null}
                {item.entityType === "content_item" ? (
                  <Link
                    href="/agent/content"
                    className="mt-2 inline-block text-xs text-[#a894b0] hover:text-[#ece8e4]"
                  >
                    Open Content Studio
                  </Link>
                ) : null}
                {item.status === "pending" ? (
                  <div className="mt-4 space-y-3">
                    <Field label="Decision notes">
                      <Textarea
                        value={notes[item.id] || ""}
                        onChange={(e) =>
                          setNotes((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                      />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void decide(item.id, "approved")}
                      >
                        Approve
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        disabled={busyId === item.id}
                        onClick={() => void decide(item.id, "rejected")}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ) : item.notes ? (
                  <p className="mt-3 text-xs text-[#8f8a86]">Notes: {item.notes}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
