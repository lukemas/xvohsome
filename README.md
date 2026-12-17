# xvohsome

This repository contains the public xvohsome site and the private **xvohsome Marketing Agent**.

The public site still lives at `/`. The Marketing Agent lives at `/agent`.

## Marketing Agent

### Phase 1 core

Owner authentication, editable artist profile, dashboard with real workspace data, and a release manager with track, artwork, and audio uploads.

### n8n automation foundation (Increment A)

n8n is the central automation engine. Increment A adds:

- Automation tables in Postgres/Supabase
- Secure Next.js ↔ n8n webhook trigger and callback APIs
- Workflow registry and execution history UI at `/agent/automation`
- Honest unavailable states until n8n is configured

### Phase 2 campaigns + content (Increment B)

- Campaigns, campaign tasks, content items, AI tasks, Artist Brain tables
- Triggerable workflows: `release_campaign_trigger`, `ai_marketing_strategy`, `generate_social_content` (plus smoke)
- Approvals UI with hybrid review; approving a campaign can start content generation
- Content Studio drafts; **no social publishing** yet
- OpenAI credentials belong in **n8n only**. The Next.js app does not call OpenAI

### Phase 3 playlist intelligence (Increment C)

- Playlist, match, curator, contact, and outreach tables
- Triggerable workflows: Spotify discovery, description extraction, contact research, match scoring, outreach prep, XLSX export
- UI: Playlist Discovery, Curator CRM, Outreach; real XLSX export from workspace data
- Verified contacts require a source; no invented emails; no auto-send
- In-app Spotify discovery via Client Credentials when `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` are set (otherwise n8n)

### Phase 4 social publishing + analytics (Increment D)

- Social accounts, encrypted OAuth tokens, scheduled posts, publications, analytics snapshots
- Triggerable publish/schedule/analytics workflows via n8n
- UI: Social Accounts, Calendar, Analytics
- Connected/published only after real provider ids/urls; no fabricated metrics

Platform OAuth secrets belong in n8n. Tokens in Postgres are encrypted at rest and never sent to the browser.

### Phase 5 ops + n8n workflow pack (Increment E)

- Importable n8n stubs in `n8n/workflows/` (+ `n8n/CONTRACT.md`)
- Mirrored scheduled tasks UI on Automation
- Daily marketing reports from real workspace counts (`/agent/reports`)
- Ops workflows triggerable: status sync, follow-ups, approval notifications, campaign schedules

```bash
npm run n8n:generate   # regenerate workflow JSON stubs
```

### Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000/agent](http://localhost:3000/agent). On first visit, create the owner account. The artist profile is seeded with the xvohsome brand context.

If `DATABASE_URL` is unset, local development uses an embedded PGlite database in `.pglite/` and stores uploads on disk under `storage/agent-uploads/`. The UI labels that mode. It is for development only.

### Production environment

Required for the app:

- `DATABASE_URL` — PostgreSQL / Supabase
- `AUTH_SECRET`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_STORAGE_BUCKET`

Required together when you have an n8n instance:

- `N8N_WEBHOOK_BASE_URL`
- `N8N_WEBHOOK_SECRET`
- `N8N_CALLBACK_SECRET`
- `APP_BASE_URL` — used to build callback URLs for n8n

Optional:

- `DATABASE_URL_UNPOOLED`
- `AGENT_UPLOAD_DIR`
- `N8N_API_BASE_URL` / `N8N_API_KEY`

```bash
npm run build
npm start
```

The build runs `scripts/migrate.mjs` when `DATABASE_URL` is set.

Secrets belong in environment variables only. Do not put them in client code or commit them.

### Public site

The existing Next.js pages and Laravel release API are unchanged. Docker Compose for that stack remains in `docker-compose.yml`.
