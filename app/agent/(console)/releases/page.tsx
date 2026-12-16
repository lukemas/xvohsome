"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, Panel, StatusPill } from "@/components/agent/ui";
import type { ReleaseSummary } from "@/lib/agent/types";

export default function ReleasesPage() {
  const [releases, setReleases] = useState<ReleaseSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/releases");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load releases.");
      setReleases(body.releases);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load releases.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader
        eyebrow="Catalog"
        title="Releases"
        description="Create and manage release metadata, tracks, artwork, and audio."
        actions={
          <Link href="/agent/releases/new">
            <Button type="button">New release</Button>
          </Link>
        }
      />
      {loading ? <LoadingState label="Loading releases" /> : null}
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error && releases && releases.length === 0 ? (
        <EmptyState title="No releases yet" detail="Create the first release to start the catalog." />
      ) : null}
      {!loading && !error && releases && releases.length > 0 ? (
        <Panel className="overflow-x-auto p-0">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-white/8 text-xs uppercase tracking-[0.14em] text-[#8f8a86]">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Tracks</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {releases.map((release) => (
                <tr key={release.id} className="border-b border-white/6 last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/agent/releases/${release.id}`} className="text-[#ece8e4] hover:text-[#cfc6d4]">
                      {release.title}
                    </Link>
                    <p className="text-xs text-[#8f8a86]">{release.artistName}</p>
                  </td>
                  <td className="px-4 py-3 uppercase text-[#b7b1ab]">{release.releaseType}</td>
                  <td className="px-4 py-3 text-[#b7b1ab]">{release.releaseDate || "—"}</td>
                  <td className="px-4 py-3 text-[#b7b1ab]">{release.trackCount}</td>
                  <td className="px-4 py-3">
                    <StatusPill>{release.campaignStatus}</StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}
    </div>
  );
}
