"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/agent", label: "Dashboard" },
  { href: "/agent/releases", label: "Releases" },
  { href: "/agent/automation", label: "Automation" },
  { href: "/agent/campaigns", label: "Campaigns" },
  { href: "/agent/content", label: "Content Studio" },
  { href: "/agent/approvals", label: "Approvals" },
  { href: "/agent/calendar", label: "Calendar", soon: true },
  { href: "/agent/social", label: "Social Accounts", soon: true },
  { href: "/agent/playlists", label: "Playlist Discovery", soon: true },
  { href: "/agent/curators", label: "Curator CRM", soon: true },
  { href: "/agent/outreach", label: "Outreach", soon: true },
  { href: "/agent/analytics", label: "Analytics", soon: true },
  { href: "/agent/brain", label: "Artist Brain" },
  { href: "/agent/profile", label: "Artist Profile" },
  { href: "/agent/settings", label: "Settings" },
];

export function Sidebar({
  artistName,
  onNavigate,
}: {
  artistName: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-64 flex-col border-r border-white/8 bg-[#121214]">
      <div className="border-b border-white/8 px-5 py-5">
        <p className="text-[11px] uppercase tracking-[0.28em] text-[#a894b0]">Marketing Agent</p>
        <p className="mt-2 text-lg font-semibold tracking-wide text-[#ece8e4]">{artistName}</p>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV.map((item) => {
          const active =
            item.href === "/agent" ? pathname === "/agent" : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                active ? "bg-[#8d7a98]/20 text-[#f0eaf2]" : "text-[#b7b1ab] hover:bg-white/5 hover:text-[#ece8e4]"
              }`}
            >
              <span>{item.label}</span>
              {item.soon ? <span className="text-[10px] uppercase tracking-[0.14em] text-[#7d7874]">Soon</span> : null}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/8 px-5 py-4 text-xs text-[#7d7874]">
        <Link href="/" className="hover:text-[#cfc6d4]">
          Back to xvohsome.com
        </Link>
      </div>
    </aside>
  );
}
