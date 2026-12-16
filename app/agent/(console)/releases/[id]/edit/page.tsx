"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formToPayload, ReleaseForm, releaseToForm } from "@/components/agent/ReleaseForm";
import { ErrorState, LoadingState, PageHeader, Panel } from "@/components/agent/ui";
import type { ReleaseDetail } from "@/lib/agent/types";

export default function EditReleasePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [release, setRelease] = useState<ReleaseDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/agent/releases/${params.id}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load release.");
      setRelease(body.release);
    })().catch((err) => setError(err instanceof Error ? err.message : "Could not load release."));
  }, [params.id]);

  if (error) return <ErrorState message={error} />;
  if (!release) return <LoadingState label="Loading release" />;

  return (
    <div>
      <PageHeader eyebrow="Release Manager" title={`Edit ${release.title}`} />
      <Panel>
        <ReleaseForm
          initial={releaseToForm(release)}
          submitLabel="Save release"
          onSubmit={async (values) => {
            const res = await fetch(`/api/agent/releases/${release.id}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(formToPayload(values)),
            });
            const body = await res.json();
            if (!res.ok) throw new Error(body.error || "Could not save release.");
            router.push(`/agent/releases/${release.id}`);
          }}
        />
      </Panel>
    </div>
  );
}
