import { outboundAuthHeaders, webhookSecret } from "./auth";
import type { N8nHealth } from "./types";

const DEFAULT_TIMEOUT_MS = 15_000;

export function n8nBaseUrl(): string {
  return (process.env.N8N_WEBHOOK_BASE_URL?.trim() || "").replace(/\/$/, "");
}

export function n8nConfigured(): boolean {
  return Boolean(n8nBaseUrl() && webhookSecret() && process.env.N8N_CALLBACK_SECRET?.trim());
}

export function getN8nHealthSnapshot(reachable: boolean | null = null): N8nHealth {
  const baseUrlPresent = Boolean(n8nBaseUrl());
  const webhookSecretPresent = Boolean(webhookSecret());
  const callbackSecretPresent = Boolean(process.env.N8N_CALLBACK_SECRET?.trim());
  const configured = baseUrlPresent && webhookSecretPresent && callbackSecretPresent;

  if (!configured) {
    return {
      configured: false,
      reachable: null,
      status: "unavailable",
      detail:
        "n8n is not configured. Set N8N_WEBHOOK_BASE_URL, N8N_WEBHOOK_SECRET, and N8N_CALLBACK_SECRET. OpenAI stays in n8n only.",
      baseUrlPresent,
      webhookSecretPresent,
      callbackSecretPresent,
      openaiInN8nOnly: true,
    };
  }

  if (reachable === false) {
    return {
      configured: true,
      reachable: false,
      status: "unreachable",
      detail: "n8n credentials are set, but the webhook host did not respond. App data remains available.",
      baseUrlPresent,
      webhookSecretPresent,
      callbackSecretPresent,
      openaiInN8nOnly: true,
    };
  }

  return {
    configured: true,
    reachable,
    status: reachable === true ? "configured" : "configured",
    detail:
      reachable === true
        ? "n8n webhook base URL and secrets are configured. Domain workflows stay pending until built and tested."
        : "n8n webhook base URL and secrets are configured. Connectivity has not been probed in this request.",
    baseUrlPresent,
    webhookSecretPresent,
    callbackSecretPresent,
    openaiInN8nOnly: true,
  };
}

export async function probeN8nReachable(): Promise<boolean | null> {
  const base = n8nBaseUrl();
  if (!base) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_000);
  try {
    // HEAD/GET against the host root is best-effort; a network failure means unreachable.
    const response = await fetch(base, { method: "GET", signal: controller.signal, redirect: "manual" });
    return response.status > 0;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export type TriggerResult =
  | { ok: true; n8nExecutionId: string | null; responseStatus: number; body: unknown }
  | { ok: false; unavailable?: boolean; error: string; responseStatus?: number; body?: unknown };

export async function triggerN8nWebhook(input: {
  webhookPath: string;
  payload: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<TriggerResult> {
  if (!n8nConfigured()) {
    return {
      ok: false,
      unavailable: true,
      error:
        "n8n is unavailable. Configure N8N_WEBHOOK_BASE_URL, N8N_WEBHOOK_SECRET, and N8N_CALLBACK_SECRET before triggering workflows.",
    };
  }

  const path = input.webhookPath.replace(/^\//, "");
  const url = `${n8nBaseUrl()}/${path}`;
  const body = JSON.stringify(input.payload);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), input.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: outboundAuthHeaders(body),
      body,
      signal: controller.signal,
    });
    const text = await response.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = { raw: text };
    }

    if (!response.ok) {
      return {
        ok: false,
        error: `n8n webhook returned HTTP ${response.status}.`,
        responseStatus: response.status,
        body: parsed,
      };
    }

    const n8nExecutionId =
      parsed && typeof parsed === "object" && "executionId" in parsed
        ? String((parsed as { executionId: unknown }).executionId ?? "") || null
        : parsed && typeof parsed === "object" && "id" in parsed
          ? String((parsed as { id: unknown }).id ?? "") || null
          : null;

    return { ok: true, n8nExecutionId, responseStatus: response.status, body: parsed };
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "n8n webhook timed out."
        : error instanceof Error
          ? error.message
          : "n8n webhook request failed.";
    return { ok: false, unavailable: true, error: message };
  } finally {
    clearTimeout(timer);
  }
}
