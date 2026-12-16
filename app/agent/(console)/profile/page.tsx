"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, ErrorState, Field, Input, LoadingState, PageHeader, Panel, Textarea } from "@/components/agent/ui";
import { splitList } from "@/lib/agent/validation";
import type { ArtistProfile } from "@/lib/agent/types";

export default function ProfilePage() {
  const [profile, setProfile] = useState<ArtistProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/profile");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load profile.");
      setProfile(body.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/agent/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          artistName: profile.artistName,
          genres: profile.genres,
          aesthetics: profile.aesthetics,
          influences: profile.influences,
          visualIdentity: profile.visualIdentity,
          communicationStyle: profile.communicationStyle,
          biography: profile.biography,
          brandGuidelines: profile.brandGuidelines,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not save profile.");
      setProfile(body.profile);
      setNotice("Profile saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState label="Loading artist profile" />;
  if (!profile) return <ErrorState message={error || "Profile unavailable."} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Brand context"
        title="Artist Profile"
        description="Later AI modules will read this profile. Seeded from the xvohsome brand context and fully editable."
      />
      <Panel>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={save}>
          <Field label="Artist name">
            <Input
              value={profile.artistName}
              onChange={(e) => setProfile({ ...profile, artistName: e.target.value })}
              required
            />
          </Field>
          <Field label="Genres" hint="Comma-separated">
            <Input
              value={profile.genres.join(", ")}
              onChange={(e) => setProfile({ ...profile, genres: splitList(e.target.value) })}
            />
          </Field>
          <Field label="Aesthetics" hint="Comma-separated">
            <Input
              value={profile.aesthetics.join(", ")}
              onChange={(e) => setProfile({ ...profile, aesthetics: splitList(e.target.value) })}
            />
          </Field>
          <Field label="Influences" hint="Comma-separated">
            <Input
              value={profile.influences.join(", ")}
              onChange={(e) => setProfile({ ...profile, influences: splitList(e.target.value) })}
            />
          </Field>
          <div className="md:col-span-2">
            <Field label="Biography">
              <Textarea
                value={profile.biography}
                onChange={(e) => setProfile({ ...profile, biography: e.target.value })}
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Visual identity">
              <Textarea
                value={profile.visualIdentity}
                onChange={(e) => setProfile({ ...profile, visualIdentity: e.target.value })}
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Communication style">
              <Textarea
                value={profile.communicationStyle}
                onChange={(e) => setProfile({ ...profile, communicationStyle: e.target.value })}
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Brand guidelines">
              <Textarea
                value={profile.brandGuidelines}
                onChange={(e) => setProfile({ ...profile, brandGuidelines: e.target.value })}
              />
            </Field>
          </div>
          {error ? <p className="md:col-span-2 text-sm text-[#e2c4c8]">{error}</p> : null}
          {notice ? <p className="md:col-span-2 text-sm text-[#cfc6d4]">{notice}</p> : null}
          <div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save profile"}
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
