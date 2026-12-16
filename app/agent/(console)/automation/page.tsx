"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Panel,
  StatusPill,
  UnavailableState,
} from "@/components/agent/ui";
import type { AutomationExecutionRow, AutomationWorkflowRow, N8nHealth } from "@/lib/agent/n8n/types";

type WorkflowsResponse = {
  n8n: N8nHealth;
  workflows: AutomationWorkflowRow[];
};

export default function AutomationPage() {
  const [n8n, setN8n] = useState<N8nHealth | null>(null);
  const [workflows, setWorkflows] = useState<AutomationWorkflowRow[]>([]);
  const [executions, setExecutions] = useState<AutomationExecutionRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, workflowsRes, executionsRes] = await Promise.all([
        fetch("/api/agent/automation/health"),
        fetch("/api/agent/automation/workflows"),
        fetch("/api/agent/automation/executions"),
      ]);
      const healthBody = await healthRes.json();
      const workflowsBody = (await workflowsRes.json()) as WorkflowsResponse & { error?: string };
      const executionsBody = await executionsRes.json();
      if (!healthRes.ok) throw new Error(healthBody.error || "Could not load automation health.");
      if (!workflowsRes.ok) throw new Error(workflowsBody.error || "Could not load workflows.");
      if (!executionsRes.ok) throw new Error(executionsBody.error || "Could not load executions.");
      setN8n(healthBody.n8n);
      setWorkflows(workflowsBody.workflows);
      setExecutions(executionsBody.executions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load automation.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function triggerWorkflow(workflowKey: string) {
    setBusyKey(workflowKey);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/agent/automation/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflowKey,
          input: { source: "automation_page" },
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setNotice(body.error || "Trigger did not complete.");
      } else if (body.reused) {
        setNotice("Reused an existing execution for this idempotency window.");
      } else {
        setNotice(`${workflowKey}: ${body.execution?.status}.`);
      }
      if (body.n8n) setN8n(body.n8n);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Trigger failed.");
    } finally {
      setBusyKey(null);
    }
  }

  async function triggerSmoke() {
    await triggerWorkflow("automation_smoke");
  }

  if (loading) return <LoadingState label="Loading automation" />;
  if (error && !n8n) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="n8n foundation"
        title="Automation"
        description="Workflow registry and execution history. Phase 2 marketing workflows can be triggered when n8n is configured. OpenAI runs inside n8n only."
        actions={
          <Button type="button" variant="ghost" onClick={() => void load()}>
            Refresh
          </Button>
        }
      />

      {n8n?.status === "unavailable" ? (
        <div className="mb-4">
          <UnavailableState
            title="n8n is not configured"
            detail="Set N8N_WEBHOOK_BASE_URL, N8N_WEBHOOK_SECRET, and N8N_CALLBACK_SECRET when you have an n8n instance. Releases, profile, and other app data stay available."
          />
        </div>
      ) : null}
      {n8n?.status === "unreachable" ? (
        <div className="mb-4">
          <UnavailableState
            title="n8n is unreachable"
            detail={n8n.detail}
          />
        </div>
      ) : null}
      {n8n?.status === "configured" ? (
        <p className="mb-4 rounded-xl border border-[#a894b0]/30 bg-[#8d7a98]/10 px-3 py-2 text-sm text-[#d8d0dc]">
          {n8n.detail}
        </p>
      ) : null}

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-[#ece8e4]">Workflow registry</h2>
            <Button
              type="button"
              disabled={busyKey === "automation_smoke"}
              onClick={() => void triggerSmoke()}
            >
              {busyKey === "automation_smoke" ? "Triggering…" : "Run smoke test"}
            </Button>
          </div>
          <p className="mb-4 text-xs text-[#8f8a86]">
            Triggerable now: smoke, Phase 2–4 marketing/playlist/social workflows including publish and analytics
            collection. Published/connected states still require real n8n callbacks.
          </p>
          <ul className="space-y-2">
            {workflows.map((workflow) => (
              <li
                key={workflow.id}
                className="rounded-xl border border-white/8 px-3 py-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm text-[#ece8e4]">{workflow.displayName}</p>
                    <p className="mt-1 text-xs text-[#8f8a86]">{workflow.description}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill>{workflow.category}</StatusPill>
                    <StatusPill>{workflow.implementationStatus}</StatusPill>
                    {workflow.triggerableNow ? <StatusPill>triggerable</StatusPill> : null}
                    {workflow.allowManualTrigger && workflow.workflowKey !== "automation_smoke" ? (
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={busyKey === workflow.workflowKey}
                        onClick={() => void triggerWorkflow(workflow.workflowKey)}
                      >
                        {busyKey === workflow.workflowKey ? "…" : "Trigger"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Execution history</h2>
          {executions.length === 0 ? (
            <EmptyState
              title="No executions yet"
              detail="Trigger the smoke workflow after n8n is configured, or wait for later domain workflows."
            />
          ) : (
            <ul className="space-y-3">
              {executions.map((execution) => (
                <li key={execution.id} className="border-b border-white/6 pb-3 last:border-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-[#d8d2cc]">{execution.workflowKey}</p>
                    <StatusPill>{execution.status}</StatusPill>
                  </div>
                  <p className="mt-1 text-xs text-[#7d7874]">
                    {new Date(execution.createdAt).toLocaleString()}
                    {execution.n8nExecutionId ? ` · n8n ${execution.n8nExecutionId}` : ""}
                  </p>
                  {execution.errorMessage ? (
                    <p className="mt-1 text-xs text-[#e2c4c8]">{execution.errorMessage}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
