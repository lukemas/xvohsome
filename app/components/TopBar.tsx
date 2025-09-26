// components/TopBar.tsx
"use client";
import Link from "next/link";

export default function TopBar() {
  return (
    <header
      className="sticky top-0 z-20 backdrop-blur border-b"
      style={{ borderColor: "rgba(255,255,255,0.08)", background: "rgba(0,0,0,0.35)" }}
    >
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="inline-flex gap-1">
            <i className="h-3 w-3 rounded-full" style={{ background: "#FF5555", boxShadow: "0 0 10px #FF5555AA" }} />
            <i className="h-3 w-3 rounded-full" style={{ background: "#FFCA55", boxShadow: "0 0 10px #FFCA55AA" }} />
            <i className="h-3 w-3 rounded-full" style={{ background: "#4ADE80", boxShadow: "0 0 10px #4ADE80AA" }} />
          </span>
          <span className="font-semibold tracking-[0.12em] text-sm uppercase" style={{ color: "#DADAE2" }}>
            xvohsome.com - music / beats / services
          </span>
        </div>
        <nav className="hidden md:flex items-center gap-2">
          <NavLink href="/my-music">My Music</NavLink>
          <NavLink href="/services">Services</NavLink>
          <NavLink href="/beat-store">Beat Store</NavLink>
          <NavLink href="/contact">Contact</NavLink>
        </nav>
      </div>
    </header>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="px-4 py-2 text-xs font-semibold uppercase tracking-widest rounded-xl transition"
      style={{
        color: "#FFFFFF",
        border: "1px solid rgba(255,255,255,0.15)",
        background: "linear-gradient(180deg, rgba(146,123,164,0.12), rgba(0,0,0,0.5))",
      }}
    >
      {children}
    </Link>
  );
}
