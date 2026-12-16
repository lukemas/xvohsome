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
  Select,
  StatusPill,
  UnavailableState,
} from "@/components/agent/ui";
import type { CuratorContact, CuratorSummary } from "@/lib/agent/phase3-types";

export default function CuratorsPage() {
  const [curators, setCurators] = useState<CuratorSummary[]>([]);
  const [contacts, setContacts] = useState<CuratorContact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [curatorForm, setCuratorForm] = useState({
    name: "",
    spotifyUsername: "",
    profileUrl: "",
    website: "",
    instagram: "",
  });
  const [contactForm, setContactForm] = useState({
    curatorId: "",
    contactType: "email",
    value: "",
    sourceUrl: "",
    discoveryMethod: "manual",
    verificationStatus: "unverified",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/curators");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load curators.");
      setCurators(body.curators);
      setContacts(body.contacts);
      if (!contactForm.curatorId && body.curators[0]) {
        setContactForm((prev) => ({ ...prev, curatorId: body.curators[0].id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load curators.");
    } finally {
      setLoading(false);
    }
  }, [contactForm.curatorId]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveCurator(event: React.FormEvent) {
    event.preventDefault();
    setBusy("curator");
    setError(null);
    try {
      const res = await fetch("/api/agent/curators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(curatorForm),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not save curator.");
      setCuratorForm({ name: "", spotifyUsername: "", profileUrl: "", website: "", instagram: "" });
      setNotice("Curator saved.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save curator.");
    } finally {
      setBusy(null);
    }
  }

  async function saveContact(event: React.FormEvent) {
    event.preventDefault();
    setBusy("contact");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/agent/curators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contactForm),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not save contact.");
      setContactForm((prev) => ({ ...prev, value: "", sourceUrl: "" }));
      setNotice("Contact saved with explicit verification status. Guessed emails are not accepted as verified.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save contact.");
    } finally {
      setBusy(null);
    }
  }

  async function triggerResearch() {
    setBusy("research");
    setNotice(null);
    try {
      const res = await fetch("/api/agent/automation/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflowKey: "curator_contact_research",
          input: { source: "curators_page" },
        }),
      });
      const body = await res.json();
      setNotice(body.error || `curator_contact_research: ${body.execution?.status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Trigger failed.");
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <LoadingState label="Loading curator CRM" />;
  if (error && curators.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Phase 3"
        title="Curator CRM"
        description="Store researched curator profiles and public contacts. Never invent emails. Verified requires a source URL."
        actions={
          <Button type="button" disabled={busy === "research"} onClick={() => void triggerResearch()}>
            {busy === "research" ? "Starting…" : "Run contact research"}
          </Button>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="mb-4">
        <UnavailableState
          title="No guessed emails"
          detail="Contacts marked verified must include a source URL or discovery method. Research workflows write only what they actually find."
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Add curator</h2>
          <form className="space-y-3" onSubmit={saveCurator}>
            <Field label="Name">
              <Input
                value={curatorForm.name}
                onChange={(e) => setCuratorForm((prev) => ({ ...prev, name: e.target.value }))}
              />
            </Field>
            <Field label="Spotify username">
              <Input
                value={curatorForm.spotifyUsername}
                onChange={(e) =>
                  setCuratorForm((prev) => ({ ...prev, spotifyUsername: e.target.value }))
                }
              />
            </Field>
            <Field label="Profile URL">
              <Input
                value={curatorForm.profileUrl}
                onChange={(e) => setCuratorForm((prev) => ({ ...prev, profileUrl: e.target.value }))}
              />
            </Field>
            <Field label="Website">
              <Input
                value={curatorForm.website}
                onChange={(e) => setCuratorForm((prev) => ({ ...prev, website: e.target.value }))}
              />
            </Field>
            <Field label="Instagram">
              <Input
                value={curatorForm.instagram}
                onChange={(e) => setCuratorForm((prev) => ({ ...prev, instagram: e.target.value }))}
              />
            </Field>
            <Button type="submit" disabled={busy === "curator"}>
              Save curator
            </Button>
          </form>
        </Panel>

        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Add contact</h2>
          <form className="space-y-3" onSubmit={saveContact}>
            <Field label="Curator">
              <Select
                value={contactForm.curatorId}
                onChange={(e) => setContactForm((prev) => ({ ...prev, curatorId: e.target.value }))}
                required
              >
                <option value="">Select curator</option>
                {curators.map((curator) => (
                  <option key={curator.id} value={curator.id}>
                    {curator.name || curator.spotifyUsername || curator.id.slice(0, 8)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Type">
              <Select
                value={contactForm.contactType}
                onChange={(e) => setContactForm((prev) => ({ ...prev, contactType: e.target.value }))}
              >
                <option value="email">Email</option>
                <option value="instagram">Instagram</option>
                <option value="website">Website</option>
                <option value="form">Form</option>
                <option value="other">Other</option>
              </Select>
            </Field>
            <Field label="Value">
              <Input
                value={contactForm.value}
                onChange={(e) => setContactForm((prev) => ({ ...prev, value: e.target.value }))}
                required
              />
            </Field>
            <Field label="Source URL" hint="Required to mark verified.">
              <Input
                value={contactForm.sourceUrl}
                onChange={(e) => setContactForm((prev) => ({ ...prev, sourceUrl: e.target.value }))}
              />
            </Field>
            <Field label="Verification">
              <Select
                value={contactForm.verificationStatus}
                onChange={(e) =>
                  setContactForm((prev) => ({ ...prev, verificationStatus: e.target.value }))
                }
              >
                <option value="unverified">Unverified</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
                <option value="unavailable">Unavailable</option>
              </Select>
            </Field>
            <Button type="submit" disabled={busy === "contact"}>
              Save contact
            </Button>
          </form>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Curators ({curators.length})</h2>
          {curators.length === 0 ? (
            <EmptyState title="No curators" detail="Add manually or wait for playlist research callbacks." />
          ) : (
            <ul className="space-y-2">
              {curators.map((curator) => (
                <li key={curator.id} className="rounded-xl border border-white/8 px-3 py-2">
                  <p className="text-sm text-[#ece8e4]">{curator.name || curator.spotifyUsername || "Unnamed"}</p>
                  <p className="mt-1 text-xs text-[#8f8a86]">
                    {curator.contactCount} contacts · {curator.country || "No country"} ·{" "}
                    {curator.instagram || "No Instagram"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Contacts ({contacts.length})</h2>
          {contacts.length === 0 ? (
            <EmptyState title="No contacts" detail="Extract from playlist descriptions or research public pages." />
          ) : (
            <ul className="space-y-2">
              {contacts.map((contact) => (
                <li key={contact.id} className="rounded-xl border border-white/8 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-[#ece8e4]">
                      {contact.curatorName} · {contact.value}
                    </p>
                    <StatusPill>{contact.verificationStatus}</StatusPill>
                  </div>
                  <p className="mt-1 text-xs text-[#8f8a86]">
                    {contact.contactType} · {contact.discoveryMethod || "unspecified"}
                    {contact.sourceUrl ? ` · ${contact.sourceUrl}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
