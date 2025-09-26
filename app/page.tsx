"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import Link from "next/link";

// === XVOHSOME — Electric Indigo Theme ===
// Palette: Night #0A0A0A (bg), Electric Indigo #6333DC (primary), White #FFFFFF, Mountbatten Pink #927BA4 (accent)

const COLORS = {
  night: "#0A0A0A",
  indigo: "#6333DC",
  white: "#FFFFFF",
  pink: "#927BA4",
};

const SPOTIFY_EMBED_URL =
  "https://open.spotify.com/embed/playlist/6LMvU0jjH3ddh5jxSLDjzE?utm_source=generator"; // your playlist

export default function XvohsomeY2K() {
  return (
    <div
      className="min-h-screen text-zinc-100 relative overflow-hidden"
      style={{
        backgroundColor: COLORS.night,
      }}
    >
      <BgSystem />
      <TopBar />
      <Hero />
      <Ticker />
      <Panels />
      <Footer />
    </div>
  );
}

// ===== Background System: grid + glow + scanlines =====
function BgSystem() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      {/* deep vignette with Electric Indigo */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 80% at 50% -10%, rgba(99,51,220,0.22), transparent 60%)",
        }}
      />
      {/* diagonal grid */}
      <div
        className="absolute inset-0 opacity-20 mix-blend-screen"
        style={{
          backgroundImage:
            "linear-gradient(135deg, rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(225deg, rgba(255,255,255,.05) 1px, transparent 1px)",
          backgroundSize: "24px 24px, 24px 24px",
          backgroundPosition: "0 0, 12px 12px",
        }}
      />
      {/* soft neon blobs — Indigo & Mountbatten Pink */}
      <div
        className="absolute -top-24 -left-20 h-[42rem] w-[42rem] rounded-full blur-[100px]"
        style={{ backgroundColor: "rgba(99,51,220,0.28)" }}
      />
      <div
        className="absolute top-40 -right-24 h-[36rem] w-[36rem] rounded-full blur-[110px]"
        style={{ backgroundColor: "rgba(146,123,164,0.28)" }}
      />
      {/* CRT scanlines */}
      <div
        className="absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,.08) 1px, transparent 1px)",
          backgroundSize: "100% 3px",
        }}
      />
      {/* subtle noise */}
      <NoiseLayer />
    </div>
  );
}

function NoiseLayer() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return; const ctx = c.getContext("2d"); if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const draw = () => {
      c.width = Math.floor(window.innerWidth * dpr);
      c.height = Math.floor(window.innerHeight * dpr);
      const { width: w, height: h } = c;
      const img = ctx.createImageData(w, h);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 35;
        img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 18;
      }
      ctx.putImageData(img, 0, 0);
    };
    draw();
    const onR = () => draw();
    window.addEventListener("resize", onR);
    const id = setInterval(draw, 400);
    return () => { clearInterval(id); window.removeEventListener("resize", onR); };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 mix-blend-overlay" />;
}

// ===== Top bar with chrome-y buttons =====
function TopBar() {
  return (
    <header className="sticky top-0 z-20 backdrop-blur border-b" style={{ borderColor: "rgba(255,255,255,0.08)", background: "rgba(0,0,0,0.35)" }}>
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="inline-flex gap-1">
            <Dot color="#FF5555" />
            <Dot color="#FFCA55" />
            <Dot color="#4ADE80" />
          </span>
          <span className="font-semibold tracking-[0.12em] text-sm uppercase" style={{ color: "#DADAE2" }}>xvohsome // electric indigo</span>
        </div>
        <nav className="hidden md:flex items-center gap-2">
  <Link href="/my-music" className="px-4 py-2 text-xs font-semibold uppercase tracking-widest rounded-xl border border-white/15 bg-gradient-to-b from-zinc-900/80 to-black/60 hover:from-[#6333DC4D] hover:to-[#927BA433] transition">
    My Music
  </Link>
  <Link href="/services" className="px-4 py-2 text-xs font-semibold uppercase tracking-widest rounded-xl border border-white/15 bg-gradient-to-b from-zinc-900/80 to-black/60 hover:from-[#6333DC4D] hover:to-[#927BA433] transition">
    Services
  </Link>
  <Link href="/beat-store" className="px-4 py-2 text-xs font-semibold uppercase tracking-widest rounded-xl border border-white/15 bg-gradient-to-b from-zinc-900/80 to-black/60 hover:from-[#6333DC4D] hover:to-[#927BA433] transition">
    Beat Store
  </Link>
  <Link href="/contact" className="px-4 py-2 text-xs font-semibold uppercase tracking-widest rounded-xl border border-white/15 bg-gradient-to-b from-zinc-900/80 to-black/60 hover:from-[#6333DC4D] hover:to-[#927BA433] transition">
    Contact
  </Link>
</nav>
      </div>
    </header>
  );
}

function Dot({ color }: { color: string }) {
  return (
    <i
      className={`h-3 w-3 rounded-full shadow-[0_0_10px]`}
      style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}AA` }}
    />
  );
}

function NeoBtn({ href = "#", children }: { href?: string; children: any }) {
  return (
    <a
      href={href}
      className="px-4 py-2 text-xs font-semibold uppercase tracking-widest rounded-xl transition"
      style={{
        color: COLORS.white,
        border: "1px solid rgba(255,255,255,0.15)",
        background:
          "linear-gradient(180deg, rgba(146,123,164,0.12), rgba(0,0,0,0.5))",
      }}
      onMouseOver={(e) =>
        ((e.currentTarget as HTMLAnchorElement).style.background =
          "linear-gradient(180deg, rgba(99,51,220,0.25), rgba(146,123,164,0.2))")
      }
      onMouseOut={(e) =>
        ((e.currentTarget as HTMLAnchorElement).style.background =
          "linear-gradient(180deg, rgba(146,123,164,0.12), rgba(0,0,0,0.5))")
      }
    >
      {children}
    </a>
  );
}

// ===== HERO =====
function Hero() {
  return (
    <section className="mx-auto max-w-7xl px-4 md:px-6 pt-10 md:pt-16">
      <div className="grid lg:grid-cols-2 gap-8 items-center">
        <div className="relative -top-16">
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-4xl md:text-6xl font-extrabold leading-[0.95]"
            style={{ textShadow: "0 0 24px rgba(146,123,164,.35), 0 0 2px rgba(255,255,255,.2)" }}
          >
            <span
              className="block text-transparent bg-clip-text"
              style={{
                backgroundImage: `linear-gradient(90deg, ${COLORS.indigo}, ${COLORS.pink}, ${COLORS.white})`,
              }}
            >
              XVOHSOME
            </span>
            VAULT
          </motion.h1>
          <p className="mt-4 max-w-xl" style={{ color: "#C7C7D1" }}>
            Lofi house & deep electronic cuts with a nostalgic, early‑web sheen. Electric indigo glow. Mountbatten haze.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <CtaPrimary href="#listen">Play Playlist</CtaPrimary>
            <CtaGhost href="#beatstore">Open Beat Store</CtaGhost>
          </div>
          <ul className="mt-5 text-xs flex flex-wrap gap-x-4 gap-y-1" style={{ color: "#A8A8B6" }}>

          </ul>
        </div>
        <motion.div initial={{ opacity: 0, scale: .98 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: .1, duration: .5 }}>
          <PlayerCard />
        </motion.div>
      </div>
    </section>
  );
}

function CtaPrimary({ href, children }: { href: string; children: any }) {
  return (
    <a
      href={href}
      className="inline-flex items-center justify-center rounded-2xl px-5 py-3 text-sm font-bold uppercase tracking-wider ring-1 transition"
      style={{
        color: COLORS.white,
        borderColor: "rgba(255,255,255,0.12)",
        background: `linear-gradient(180deg, ${COLORS.indigo}, ${COLORS.pink})`,
        boxShadow: `0 10px 25px ${COLORS.indigo}59`,
      }}
      onMouseOver={(e) => ((e.currentTarget as HTMLAnchorElement).style.background = `linear-gradient(180deg, ${COLORS.indigo}, ${COLORS.indigo})`)}
      onMouseOut={(e) => ((e.currentTarget as HTMLAnchorElement).style.background = `linear-gradient(180deg, ${COLORS.indigo}, ${COLORS.pink})`)}
    >
      {children}
    </a>
  );
}

function CtaGhost({ href, children }: { href: string; children: any }) {
  return (
    <a
      href={href}
      className="inline-flex items-center justify-center rounded-2xl px-5 py-3 text-sm font-bold uppercase tracking-wider ring-1 transition"
      style={{
        color: COLORS.white,
        borderColor: "rgba(255,255,255,0.15)",
        background: "rgba(255,255,255,0.06)",
      }}
      onMouseOver={(e) => ((e.currentTarget as HTMLAnchorElement).style.background = "rgba(146,123,164,0.16)")}
      onMouseOut={(e) => ((e.currentTarget as HTMLAnchorElement).style.background = "rgba(255,255,255,0.06)")}
    >
      {children}
    </a>
  );
}

function PlayerCard() {
  return (
    <div
      className="relative rounded-3xl p-1 ring-1 shadow-[0_20px_60px_rgba(0,0,0,0.5)]"
      style={{
        background: `linear-gradient(180deg, rgba(255,255,255,.22), rgba(255,255,255,.06))`,
        borderColor: "rgba(255,255,255,0.25)",
      }}
    >
      <div
        className="rounded-3xl p-4"
        style={{ background: "linear-gradient(135deg, #0B0B10, #111216)" }}
      >
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs uppercase tracking-[0.3em]" style={{ color: "#9EA0B8" }}>now playing</span>
          <span className="text-xs" style={{ color: COLORS.pink }}>xvohsome.fm</span>
        </div>
        <div className="w-full overflow-hidden rounded-2xl ring-1 bg-black/50" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
          <iframe
            className="w-full h-[280px] md:h-[460px]"
            src={SPOTIFY_EMBED_URL}
            loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          />
        </div>
        <div className="mt-4 flex items-center gap-2">
          <Knob /> <Knob /> <Knob />
          <div className="ml-auto text-[10px]" style={{ color: "#6333DC" }}>stereo · 44.1kHz</div>
        </div>
      </div>
    </div>
  );
}

function Knob() {
  return (
    <div
      className="h-6 w-6 rounded-full ring-1"
      style={{
        background: "linear-gradient(180deg, #6B6B78, #2F2F38)",
        borderColor: "rgba(255,255,255,0.2)",
        boxShadow:
          "inset 0 2px 2px rgba(255,255,255,.2), inset 0 -2px 4px rgba(0,0,0,.5)",
      }}
    />
  );
}

// ===== Scrolling ticker / marquee =====
function Ticker() {
  return (
    <div className="mt-10 backdrop-blur border-y" style={{ borderColor: "rgba(255,255,255,0.08)", background: "rgba(0,0,0,0.3)" }}>
      <div className="relative overflow-hidden">
        <motion.div
          initial={{ x: 0 }}
          animate={{ x: "-50%" }}
          transition={{ repeat: Infinity, duration: 18, ease: "linear" }}
          className="whitespace-nowrap text-sm uppercase tracking-[0.35em] py-3"
          style={{ color: "#D9D9E2" }}
        >
          ✦ NEW: Limited cassette drop · ✦ Custom beats available · ✦ Follow @xvohsome · ✦ Pre‑save the next single · ✦
        </motion.div>
      </div>
    </div>
  );
}

// ===== Panels (3 cards) =====
function Panels() {
  return (
    <section id="music" className="mx-auto max-w-7xl px-4 md:px-6 py-14">
      <div className="grid md:grid-cols-3 gap-6">
      // Panels() – change hrefs
<Panel title="My Music" desc="Stream EPs, singles & live sets across platforms." href="/my-music" />
<Panel title="Production Services" desc="Custom beats, mixing, mastering & sound design." href="/services" />
<Panel title="Beat Store" desc="Buy non-exclusive or exclusive beats, previews & licenses." href="/beat-store" />

      </div>
      <div className="mt-10 flex items-center justify-center">
        <CtaPrimary href="#contact">Request a Custom Beat</CtaPrimary>
      </div>
    </section>
  );
}

function Panel({ title, desc, href }: { title: string; desc: string; href: string }) {
  return (
    <a
      href={href}
      className="group relative rounded-3xl p-5 overflow-hidden ring-1 shadow-[0_20px_60px_rgba(0,0,0,.45)]"
      style={{
        background: "linear-gradient(135deg, #0B0B10, #141420)",
        borderColor: "rgba(255,255,255,0.15)",
      }}
    >
      <div
        className="absolute -top-16 -right-16 h-40 w-40 rounded-full blur-3xl transition"
        style={{ backgroundColor: "rgba(146,123,164,0.25)" }}
      />
      <h3 className="text-lg font-semibold tracking-wide" style={{ textShadow: `0 0 10px ${COLORS.indigo}59` }}>
        {title}
      </h3>
      <p className="mt-1 text-sm" style={{ color: "#A6A7B8" }}>
        {desc}
      </p>
      <div className="mt-4 inline-flex items-center gap-2 text-xs transition" style={{ color: COLORS.indigo }}>
        Explore <span className="i-lucide-chevron-right" />
      </div>
      <style jsx>{`
        a.group:hover .inline-flex { color: ${COLORS.pink}; }
      `}</style>
    </a>
  );
}

// ===== Footer =====
function Footer() {
  return (
    <footer id="contact" className="border-t" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <p className="text-xs" style={{ color: "#9EA0B8" }}>
          © {new Date().getFullYear()} xvohsome — Future nostalgia.
        </p>
        <div className="flex items-center gap-4 text-sm">
          <a className="hover:underline" style={{ color: COLORS.white }} href="mailto:hello@xvohsomeworld.com">hello@xvohsomeworld.com</a>
          <span className="opacity-40">·</span>
          <a className="hover:underline" style={{ color: COLORS.pink }} href="https://instagram.com">Instagram</a>
          <a className="hover:underline" style={{ color: COLORS.indigo }} href="https://spotify.com">Spotify</a>
          <a className="hover:underline" style={{ color: COLORS.white }} href="https://youtube.com">YouTube</a>
        </div>
      </div>
    </footer>
  );
}
