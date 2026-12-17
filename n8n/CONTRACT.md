# xvohsome ↔ n8n contract

## Env (n8n)

| Variable | Purpose |
| --- | --- |
| `N8N_WEBHOOK_SECRET` | Must match app outbound `X-Agent-Webhook-Secret` |
| `N8N_CALLBACK_SECRET` | Sent back on callbacks as `X-Agent-Webhook-Secret` |
| `APP_BASE_URL` | Optional; prefer `callbackUrl` from the trigger payload |

OpenAI / Spotify / Meta / TikTok / YouTube credentials stay in n8n credential stores.

## App → n8n (trigger)

`POST {N8N_WEBHOOK_BASE_URL}/{workflow.n8nWebhookPath}`

Headers:

- `Content-Type: application/json`
- `X-Agent-Webhook-Secret`
- `X-Agent-Webhook-Timestamp`
- `X-Agent-Webhook-Signature` (`hex(hmac_sha256(secret, "{timestamp}.{body}"))`)

Body:

```json
{
  "executionId": "uuid",
  "workspaceId": "uuid",
  "workflowKey": "ai_marketing_strategy",
  "callbackUrl": "https://app.example/api/agent/automation/callbacks",
  "input": {},
  "entityType": "release",
  "entityId": "uuid",
  "triggeredByUserId": "uuid"
}
```

Respond quickly with HTTP 2xx. Prefer `{ "ok": true, "executionId": "..." }`.

## n8n → app (callback)

`POST {callbackUrl}`

Auth: `X-Agent-Webhook-Secret: {N8N_CALLBACK_SECRET}` (or HMAC with the same headers as outbound).

Body:

```json
{
  "executionId": "uuid",
  "status": "completed",
  "n8nExecutionId": "optional",
  "errorMessage": "optional",
  "output": {}
}
```

`status`: `running` | `completed` | `failed` | `cancelled` | `pending_approval`

### Output shapes the app persists

- Campaigns / content / approvals (Phase 2)
- Playlists / curators / outreach (Phase 3)
- Social accounts / scheduled posts / publications / analytics (Phase 4)
- `marketingReports` / `report` (Phase 5)

Rules:

- Never mark a social account `connected` without `externalAccountId`
- Never mark a publication `published` without `externalPostId` or `externalUrl`
- Never invent analytics or report metrics — omit empty arrays instead

## Import

1. Import JSON files from `n8n/workflows/`
2. Set n8n env secrets
3. Activate workflows
4. Point the app `N8N_WEBHOOK_BASE_URL` at your n8n host
5. Trigger **Automation smoke** from `/agent/automation`
