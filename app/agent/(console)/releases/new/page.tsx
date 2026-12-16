"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { emptyReleaseForm, formToPayload, ReleaseForm } from "@/components/agent/ReleaseForm";
import { ErrorState, LoadingState, PageHeader, Panel } from "@/components/agent/ui";

export default function NewReleasePage() {
  const router = useRouter();
  const [artistName, setArtistName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/agent/profile");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load artist name.");
      setArtistName(body.profile?.artistName || "xvohsome");
    })().catch((err) => setError(err instanceof Error ? err.message : "Could not load profile."));
  }, []);

  if (error) return <ErrorState message={error} />;
  if (!artistName) return <LoadingState label="Preparing release form" />;

  return (
    <div>
      <PageHeader eyebrow="Release Manager" title="New release" description="Save metadata first, then add tracks and files on the release page." />
      <Panel>
        <ReleaseForm
          initial={emptyReleaseForm(artistName)}
          submitLabel="Create release"
          onSubmit={async (values) => {
            const res = await fetch("/api/agent/releases", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(formToPayload(values)),
            });
            const body = await res.json();
            if (!res.ok) throw new Error(body.error || "Could not create release.");
            router.push(`/agent/releases/${body.release.id}`);
          }}
        />
      </Panel>
    </div>
  );
}
