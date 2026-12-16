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
  StatusPill,
  UnavailableState,
} from "@/components/agent/ui";
import type { AutomationExecutionRow, AutomationWorkflowRow, N8nHealth } from "@/lib/agent/n8n/types";
import type { ScheduledTask } from "@/lib/agent/phase5-types";

type WorkflowsResponse = {
  n8n: N8nHealth;
  workflows: AutomationWorkflowRow[];
};

export default function AutomationPage() {
  const [n8n, setN8n] = useState<N8nHealth | null>(null);
  const [workflows, setWorkflows] = useState<AutomationWorkflowRow[]>([]);
  const [executions, setExecutions] = useState<AutomationExecutionRow[]>([]);
  const [tasks, setTasks] = useState<ScheduledTask[]>([]);
  const [scheduleKey, setScheduleKey] = useState("daily_marketing_report");
  const [cronExpression, setCronExpression] = useState("0 9 * * *");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, workflowsRes, executionsRes, schedulesRes] = await Promise.all([
        fetch("/api/agent/automation/health"),
        fetch("/api/agent/automation/workflows"),
        fetch("/api/agent/automation/executions"),
        fetch("/api/agent/schedules"),
      ]);
      const healthBody = await healthRes.json();
      const workflowsBody = (await workflowsRes.json()) as WorkflowsResponse & { error?: string };
      const executionsBody = await executionsRes.json();
      const schedulesBody = await schedulesRes.json();
      if (!healthRes.ok) throw new Error(healthBody.error || "Could not load automation health.");
      if (!workflowsRes.ok) throw new Error(workflowsBody.error || "Could not load workflows.");
      if (!executionsRes.ok) throw new Error(executionsBody.error || "Could not load executions.");
      if (!schedulesRes.ok) throw new Error(schedulesBody.error || "Could not load schedules.");
      setN8n(healthBody.n8n);
      setWorkflows(workflowsBody.workflows);
      setExecutions(executionsBody.executions);
      setTasks(schedulesBody.tasks);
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

  async function saveSchedule() {
    setBusyKey("schedule-save");
    setNotice(null);
    try {
      const res = await fetch("/api/agent/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflowKey: scheduleKey,
          cronExpression,
          enabled: true,
          notes: "Mirrored from Automation UI",
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not save schedule.");
      setTasks(body.tasks);
      setNotice(`Schedule saved for ${scheduleKey}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save schedule.");
    } finally {
      setBusyKey(null);
    }
  }

  async function removeSchedule(id: string) {
    setBusyKey(id);
    try {
      const res = await fetch(`/api/agent/schedules?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not delete schedule.");
      setTasks(body.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete schedule.");
    } finally {
      setBusyKey(null);
    }
  }

  if (loading) return <LoadingState label="Loading automation" />;
  if (error && !n8n) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="n8n foundation"
        title="Automation"
        description="Workflow registry, mirrored schedules, and execution history. Import graphs from /n8n/workflows. OpenAI and platform APIs run inside n8n only."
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
            Triggerable now: smoke, Phase 2–5 domain/ops workflows. Import stubs from <code>n8n/workflows</code>.
            Published/connected/metrics still require real provider callbacks.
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

        <div className="space-y-4">
          <Panel>
            <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Mirrored schedules</h2>
            <p className="mb-3 text-xs text-[#8f8a86]">
              UI mirror only — n8n Cron remains the runner. Enabling here does not invent runs.
            </p>
            <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <Field label="Workflow key">
                <Input value={scheduleKey} onChange={(e) => setScheduleKey(e.target.value)} />
              </Field>
              <Field label="Cron">
                <Input value={cronExpression} onChange={(e) => setCronExpression(e.target.value)} />
              </Field>
              <div className="flex items-end">
                <Button
                  type="button"
                  disabled={busyKey === "schedule-save"}
                  onClick={() => void saveSchedule()}
                >
                  Save
                </Button>
              </div>
            </div>
            {tasks.length === 0 ? (
              <EmptyState title="No schedules" detail="Add a mirrored schedule for daily report or sync workflows." />
            ) : (
              <ul className="space-y-2">
                {tasks.map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/8 px-3 py-2">
                    <div>
                      <p className="text-sm text-[#d8d2cc]">{task.workflowKey}</p>
                      <p className="text-xs text-[#8f8a86]">{task.cronExpression || "one-shot"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill>{task.enabled ? "enabled" : "disabled"}</StatusPill>
                      <Button type="button" variant="ghost" onClick={() => void removeSchedule(task.id)}>
                        Remove
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Execution history</h2>
            {executions.length === 0 ? (
              <EmptyState
                title="No executions yet"
                detail="Trigger the smoke workflow after n8n is configured, or import the workflow pack first."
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
    </div>
  );
}
