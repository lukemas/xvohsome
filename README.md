# xvohsome

This repository contains the public xvohsome site and the private **xvohsome Marketing Agent**.

The public site still lives at `/`. The Marketing Agent lives at `/agent`.

## Marketing Agent — Phase 1

Phase 1 includes owner authentication, an editable artist profile, a dashboard backed by real workspace data, and a release manager with track, artwork, and audio uploads.

Later modules appear in the sidebar as unavailable stubs. They do not show sample metrics or fake connected accounts.

### Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000/agent](http://localhost:3000/agent). On first visit, create the owner account. The artist profile is seeded with the xvohsome brand context.

If `DATABASE_URL` is unset, local development uses an embedded PGlite database in `.pglite/` and stores uploads on disk under `storage/agent-uploads/`. The UI labels that mode. It is for development only.

### Production

Set these environment variables:

- `DATABASE_URL` — PostgreSQL connection string (Supabase or another Postgres host)
- `AUTH_SECRET` — long random string
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_STORAGE_BUCKET`

Optional:

- `DATABASE_URL_UNPOOLED` — direct connection for migrations through a pooler
- `AGENT_UPLOAD_DIR` — local upload directory for non-production runs

```bash
npm run build
npm start
```

The build runs `scripts/migrate.mjs` when `DATABASE_URL` is set.

Secrets belong in environment variables only. Do not put them in client code or commit them.

### Public site

The existing Next.js pages and Laravel release API are unchanged. Docker Compose for that stack remains in `docker-compose.yml`.
