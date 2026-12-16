"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "./Sidebar";

export function ConsoleShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [artistName, setArtistName] = useState("xvohsome");
  const [userName, setUserName] = useState("");
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const statusRes = await fetch("/api/agent/auth/status");
        const status = await statusRes.json();
        if (!statusRes.ok) throw new Error(status.error || "Could not check session.");
        if (status.setupRequired) {
          router.replace("/agent/setup");
          return;
        }
        if (!status.authenticated) {
          router.replace("/agent/login");
          return;
        }
        const profileRes = await fetch("/api/agent/profile");
        const profileBody = await profileRes.json();
        if (!cancelled) {
          setUserName(status.user?.name ?? "");
          if (profileRes.ok && profileBody.profile?.artistName) {
            setArtistName(profileBody.profile.artistName);
          }
          setReady(true);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not open the agent.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function logout() {
    await fetch("/api/agent/auth/logout", { method: "POST" });
    router.replace("/agent/login");
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141416] px-4 text-sm text-[#e2c4c8]">
        {error}
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141416] text-sm text-[#9a958f]">
        Opening Marketing Agent…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#141416] text-[#d8d2cc]">
      <div className="flex min-h-screen">
        <div className="hidden md:block">
          <Sidebar artistName={artistName} />
        </div>
        {open ? (
          <div className="fixed inset-0 z-40 md:hidden">
            <button className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} aria-label="Close menu" />
            <div className="relative h-full w-64">
              <Sidebar artistName={artistName} onNavigate={() => setOpen(false)} />
            </div>
          </div>
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-white/8 px-4 py-3 md:px-6">
            <button
              className="rounded-lg border border-white/10 px-3 py-1.5 text-xs uppercase tracking-[0.16em] text-[#cfc6d4] md:hidden"
              onClick={() => setOpen(true)}
              type="button"
            >
              Menu
            </button>
            <p className="hidden text-xs uppercase tracking-[0.2em] text-[#8f8a86] md:block">Private command center</p>
            <div className="flex items-center gap-3 text-sm text-[#b7b1ab]">
              <span>{userName}</span>
              <button className="text-[#a894b0] hover:text-[#ece8e4]" onClick={logout} type="button">
                Sign out
              </button>
            </div>
          </header>
          <main className="flex-1 px-4 py-6 md:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
