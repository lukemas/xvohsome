#!/usr/bin/env node
/**
 * Generates importable n8n workflow JSON stubs that match the app webhook registry.
 * Graphs validate the inbound secret, respond immediately, and POST a signed callback.
 * External API nodes are placeholders — credentials stay in n8n.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const workflows = [
  {
    key: "automation_smoke",
    name: "xvohsome · Automation smoke",
    path: "xvohsome/automation-smoke",
    completedOutput: {
      ok: true,
      smoke: true,
      message: "Smoke callback received. No domain writes.",
    },
  },
  {
    key: "ai_marketing_strategy",
    name: "xvohsome · AI marketing strategy",
    path: "xvohsome/ai-marketing-strategy",
    note: "Replace the Code node with OpenAI inside n8n. Do not invent strategy text in stubs.",
    completedOutput: {
      campaign: {
        status: "planning",
        notes: "Stub workflow: replace with OpenAI strategy generation in n8n.",
      },
      approvalRequest: {
        entityType: "campaign",
        summary: "Review AI strategy draft (from n8n once OpenAI is wired).",
      },
    },
  },
  {
    key: "generate_social_content",
    name: "xvohsome · Generate social content",
    path: "xvohsome/generate-social-content",
    completedOutput: {
      contentItems: [],
      note: "Stub returns empty contentItems. Wire OpenAI in n8n before expecting drafts.",
    },
  },
  {
    key: "spotify_playlist_discovery",
    name: "xvohsome · Spotify playlist discovery",
    path: "xvohsome/spotify-playlist-discovery",
    completedOutput: {
      playlists: [],
      note: "Stub returns no playlists. Add Spotify credentials in n8n.",
    },
  },
  {
    key: "curator_outreach_preparation",
    name: "xvohsome · Curator outreach preparation",
    path: "xvohsome/curator-outreach-preparation",
    completedOutput: {
      outreachMessages: [],
      note: "Stub prepares nothing. Drafts require real contacts from prior research.",
    },
  },
  {
    key: "publish_instagram",
    name: "xvohsome · Publish Instagram",
    path: "xvohsome/publish-instagram",
    failedByDefault: true,
    completedOutput: {
      publications: [],
      errorMessage: "Stub does not publish. Wire Meta Graph API in n8n.",
    },
  },
  {
    key: "publish_tiktok",
    name: "xvohsome · Publish TikTok",
    path: "xvohsome/publish-tiktok",
    failedByDefault: true,
    completedOutput: {
      publications: [],
      errorMessage: "Stub does not publish. Wire TikTok Content Posting API in n8n.",
    },
  },
  {
    key: "publish_youtube",
    name: "xvohsome · Publish YouTube",
    path: "xvohsome/publish-youtube",
    failedByDefault: true,
    completedOutput: {
      publications: [],
      errorMessage: "Stub does not publish. Wire YouTube Data API in n8n.",
    },
  },
  {
    key: "collect_social_analytics",
    name: "xvohsome · Collect social analytics",
    path: "xvohsome/collect-social-analytics",
    completedOutput: {
      analyticsSnapshots: [],
      note: "Stub returns no metrics. Never invent numbers.",
    },
  },
  {
    key: "daily_marketing_report",
    name: "xvohsome · Daily marketing report",
    path: "xvohsome/daily-marketing-report",
    completedOutput: {
      note: "App already stores a DB-backed report before trigger. Enrich only with real n8n data.",
    },
  },
  {
    key: "schedule_social_publication",
    name: "xvohsome · Schedule social publication",
    path: "xvohsome/schedule-social-publication",
    completedOutput: {
      scheduledPosts: [],
      note: "Stub schedules nothing until platform publish graphs are live.",
    },
  },
  {
    key: "status_synchronization",
    name: "xvohsome · Status synchronization",
    path: "xvohsome/status-synchronization",
    completedOutput: {
      ok: true,
      note: "Stub ack only. Extend to poll n8n executions if desired.",
    },
  },
];

function buildWorkflow(def) {
  const webhookId = "Webhook";
  const validateId = "Validate Secret";
  const respondId = "Respond";
  const callbackId = "Callback App";

  const status = def.failedByDefault ? "failed" : "completed";
  const outputJson = JSON.stringify(def.completedOutput, null, 2);

  const validateJs = `
const secret = $env.N8N_WEBHOOK_SECRET || '';
const provided = $json.headers?.['x-agent-webhook-secret']
  || $json.headers?.['X-Agent-Webhook-Secret']
  || '';
if (!secret) {
  throw new Error('N8N_WEBHOOK_SECRET is not set in n8n env.');
}
if (provided !== secret) {
  throw new Error('Invalid x-agent-webhook-secret.');
}
const body = $json.body || $json;
return [{
  json: {
    executionId: body.executionId,
    workspaceId: body.workspaceId,
    workflowKey: body.workflowKey || '${def.key}',
    callbackUrl: body.callbackUrl,
    input: body.input || {},
  }
}];
`.trim();

  const callbackBody = `
={{
JSON.stringify({
  executionId: $json.executionId,
  status: '${status}',
  n8nExecutionId: $execution.id,
  errorMessage: ${def.failedByDefault ? `'${def.completedOutput.errorMessage || "Stub failed honestly."}'` : "undefined"},
  output: ${outputJson.replace(/`/g, "\\`")}
})
}}
`.trim();

  return {
    name: def.name,
    nodes: [
      {
        parameters: {
          httpMethod: "POST",
          path: def.path,
          responseMode: "responseNode",
          options: {},
        },
        id: "1",
        name: webhookId,
        type: "n8n-nodes-base.webhook",
        typeVersion: 2,
        position: [0, 0],
        webhookId: def.key,
      },
      {
        parameters: {
          jsCode: validateJs,
        },
        id: "2",
        name: validateId,
        type: "n8n-nodes-base.code",
        typeVersion: 2,
        position: [260, 0],
      },
      {
        parameters: {
          respondWith: "json",
          responseBody:
            '={{ { ok: true, accepted: true, executionId: $json.executionId, workflowKey: $json.workflowKey } }}',
          options: {},
        },
        id: "3",
        name: respondId,
        type: "n8n-nodes-base.respondToWebhook",
        typeVersion: 1.1,
        position: [520, -120],
      },
      {
        parameters: {
          method: "POST",
          url: "={{ $json.callbackUrl }}",
          sendHeaders: true,
          headerParameters: {
            parameters: [
              { name: "Content-Type", value: "application/json" },
              {
                name: "X-Agent-Webhook-Secret",
                value: "={{ $env.N8N_CALLBACK_SECRET }}",
              },
            ],
          },
          sendBody: true,
          specifyBody: "json",
          jsonBody: `={{ JSON.stringify({ executionId: $json.executionId, status: '${status}', n8nExecutionId: String($execution.id), ${
            def.failedByDefault
              ? `errorMessage: ${JSON.stringify(def.completedOutput.errorMessage || "Stub failed honestly.")}, `
              : ""
          }output: ${JSON.stringify(def.completedOutput)} }) }}`,
          options: {},
        },
        id: "4",
        name: callbackId,
        type: "n8n-nodes-base.httpRequest",
        typeVersion: 4.2,
        position: [520, 120],
      },
    ],
    connections: {
      [webhookId]: {
        main: [[{ node: validateId, type: "main", index: 0 }]],
      },
      [validateId]: {
        main: [
          [
            { node: respondId, type: "main", index: 0 },
            { node: callbackId, type: "main", index: 0 },
          ],
        ],
      },
    },
    active: false,
    settings: { executionOrder: "v1" },
    meta: {
      templateCredsSetupCompleted: false,
      xvohsomeWorkflowKey: def.key,
      xvohsomeNote: def.note || "",
    },
    tags: [{ name: "xvohsome" }],
  };
}

const outDir = path.join(process.cwd(), "n8n", "workflows");
await mkdir(outDir, { recursive: true });
const index = [];
for (const def of workflows) {
  const file = `${def.key}.json`;
  const workflow = buildWorkflow(def);
  await writeFile(path.join(outDir, file), `${JSON.stringify(workflow, null, 2)}\n`);
  index.push({ workflowKey: def.key, file, webhookPath: `webhook/${def.path}`, name: def.name });
  console.log("wrote", file);
}
await writeFile(path.join(outDir, "index.json"), `${JSON.stringify(index, null, 2)}\n`);
console.log("wrote index.json", index.length);
