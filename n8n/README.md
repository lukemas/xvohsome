# n8n workflow pack (Increment E)

Importable stubs for the xvohsome Marketing Agent webhook registry.

- `CONTRACT.md` — trigger + callback payload rules
- `workflows/*.json` — inactive graphs that validate secrets, ack, and callback
- Regenerate with `node scripts/generate-n8n-workflows.mjs`

Publish stubs **fail honestly** (no fake `published` / `connected` / metrics). Replace Code / HTTP nodes with real provider calls when credentials exist.
