"use client";

import { useState } from "react";
import { motion } from "framer-motion";

/**
 * XVOHSOME — Services Page
 *
 * Drop into: app/services/page.tsx  (Next.js App Router)
 * or        : pages/services.tsx     (Pages Router)
 *
 * TailwindCSS required. Uses your Electric Indigo / Mountbatten Pink palette on black.
 */

const COLORS = {
  night: "#0A0A0A",
  indigo: "#6333DC",
  pink: "#927BA4",
  white: "#FFFFFF",
};

export default function ServicesPage() {
  return (
    <main className="min-h-screen" style={{ backgroundColor: COLORS.night, color: COLORS.white }}>
      <Header />
      <ServicesGrid />
      <Packages />
      <Process />
      <Faq />
      <ContactCta />
      <Footer />
    </main>
  );
}

function Header() {
  return (
    <header className="border-b border-white/10 bg-black/30 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-8">
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-3xl md:text-5xl font-extrabold leading-tight"
          style={{ textShadow: "0 0 24px rgba(146,123,164,.35)" }}
        >
          Services
        </motion.h1>
        <p className="mt-2 text-zinc-400 max-w-2xl">
          Custom beats, full‑stack production, mixing & mastering. Built for lo‑fi house and deep electronic, tuned to your story.
        </p>
      </div>
    </header>
  );
}


function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl ring-1 p-5" style={{ borderColor: "rgba(255,255,255,0.12)", background: "linear-gradient(135deg, #0B0B10, #141420)" }}>
      <div className="text-sm text-zinc-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold" style={{ textShadow: `0 0 12px ${COLORS.indigo}55` }}>{value}</div>
    </div>
  );
}

function ServicesGrid() {
  const items = [
    {
      title: "Custom Beat Production",
      desc: "Original beats tailored to your vibe (tempo, key, references). Delivery: MP3/WAV, optional stems.",
      bullets: ["Moodboards + references", "Sound selection & arrangement", "2 revisions included"],
      icon: "🎛️",
    },
    {
      title: "Mixing",
      desc: "Balance, clarity and punch for your multitrack. Hybrid analog/digital chain.",
      bullets: ["Cleanup & comping", "EQ, compression, saturation", "Basic mastering polish"],
      icon: "🎚️",
    },
    {
      title: "Mastering",
      desc: "Final loudness/translation across systems. Streaming‑ready masters.",
      bullets: ["EQ, limiting, stereo field", "ISRC/metadata support", "Multiple delivery formats"],
      icon: "✨",
    },
    {
      title: "Sound Design",
      desc: "Custom synth patches, textures, foley and FX tailored to your project.",
      bullets: ["Analog & soft synths", "One‑shots & atmospheres", "Licensing for media"],
      icon: "🧪",
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 md:px-6 py-6">
      <div className="grid md:grid-cols-2 gap-6">
        {items.map((it) => (
          <div key={it.title} className="rounded-3xl ring-1 p-5 group overflow-hidden"
               style={{ borderColor: "rgba(255,255,255,0.15)", background: "linear-gradient(135deg, #0B0B10, #141420)" }}>
            <div className="absolute -top-16 -right-16 h-40 w-40 rounded-full blur-3xl opacity-40 group-hover:opacity-60 transition"
                 style={{ background: COLORS.indigo }} />
            <div className="relative">
              <div className="text-2xl mb-2">{it.icon}</div>
              <h3 className="text-xl font-semibold" style={{ textShadow: `0 0 10px ${COLORS.indigo}59` }}>{it.title}</h3>
              <p className="mt-1 text-zinc-400 text-sm">{it.desc}</p>
              <ul className="mt-3 space-y-1 text-sm text-zinc-300">
                {it.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full" style={{ background: COLORS.pink }} />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Packages() {
  const tiers = [
    {
      name: "Starter",
      price: 49,
      note: "Personal/non‑commercial",
      features: ["MP3 320", "1 revision", "Basic license"],
      cta: "Get Starter",
    },
    {
      name: "Pro",
      price: 129,
      note: "Indie/commercial ready",
      features: ["WAV 24‑bit", "2 revisions", "Stems on request", "Commercial license"],
      cta: "Get Pro",
      highlight: true,
    },
    {
      name: "Exclusive",
      price: 399,
      note: "Full rights (single buyer)",
      features: ["WAV + Stems", "3 revisions", "Exclusive license"],
      cta: "Request Exclusive",
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 md:px-6 py-10">
      <div className="grid md:grid-cols-3 gap-6">
        {tiers.map((t) => (
          <div key={t.name}
               className={`rounded-3xl ring-1 p-6 ${t.highlight ? "scale-[1.02]" : ""}`}
               style={{
                 borderColor: "rgba(255,255,255,0.15)",
                 background: t.highlight
                   ? `linear-gradient(180deg, ${COLORS.indigo}33, rgba(255,255,255,0.06))`
                   : "linear-gradient(135deg, #0B0B10, #141420)",
                 boxShadow: t.highlight ? `0 15px 40px ${COLORS.indigo}44` : undefined,
               }}
          >
            <div className="text-sm text-zinc-400">{t.note}</div>
            <h3 className="mt-1 text-2xl font-semibold">{t.name}</h3>
            <div className="mt-2 text-3xl font-extrabold">${t.price}</div>
            <ul className="mt-4 space-y-2 text-sm text-zinc-300">
              {t.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full" style={{ background: COLORS.indigo }} />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <a
              href="#contact"
              className="mt-6 inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm ring-1"
              style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.12)", background: `linear-gradient(180deg, ${COLORS.indigo}, ${COLORS.pink})` }}
            >
              {t.cta}
            </a>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-zinc-400">* Prices are base estimates. Final quote depends on scope and usage.</p>
    </section>
  );
}

function Process() {
  const steps = [
    {
      title: "Brief",
      desc: "Share references, tempo/key (optional), and the story behind your project.",
    },
    {
      title: "Sketch",
      desc: "30–60s preview for direction. We align on palette and groove.",
    },
    {
      title: "Build",
      desc: "Arrangement, sound design, and polish. Revisions as per tier.",
    },
    {
      title: "Deliver",
      desc: "Final files + license. Optional stems and alt mixes.",
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 md:px-6 py-10">
      <h3 className="text-xl font-semibold">Process</h3>
      <div className="mt-4 grid md:grid-cols-4 gap-4">
        {steps.map((s, i) => (
          <div key={s.title} className="rounded-2xl ring-1 p-4"
               style={{ borderColor: "rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.05)" }}>
            <div className="text-sm text-zinc-400">Step {i + 1}</div>
            <div className="font-medium mt-1" style={{ textShadow: `0 0 10px ${COLORS.pink}55` }}>{s.title}</div>
            <p className="text-sm text-zinc-300 mt-1">{s.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Faq() {
  const Q = [
    {
      q: "What files do I get?",
      a: "Starter: MP3 320. Pro: WAV 24‑bit (+stems on request). Exclusive: WAV + Stems, exclusive license.",
    },
    {
      q: "How many revisions are included?",
      a: "Starter 1, Pro 2, Exclusive 3. Extra revisions available if needed.",
    },
    {
      q: "Commercial usage?",
      a: "Pro and Exclusive tiers include commercial usage. For ads/film/games, we’ll tailor a license.",
    },
    {
      q: "Turnaround time?",
      a: "Typically 3–7 days depending on scope and feedback cycles.",
    },
  ];

  const [open, setOpen] = useState<number | null>(0);

  return (
    <section className="mx-auto max-w-7xl px-4 md:px-6 py-10">
      <h3 className="text-xl font-semibold">FAQ</h3>
      <div className="mt-4 divide-y divide-white/10 rounded-2xl ring-1" style={{ background: "rgba(255,255,255,0.05)", borderColor: "rgba(255,255,255,0.12)" }}>
        {Q.map((item, i) => (
          <details key={i} open={open === i} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open ? i : null)}>
            <summary className="cursor-pointer select-none list-none p-4 flex items-center justify-between">
              <span className="font-medium">{item.q}</span>
              <span className="text-zinc-400">{open === i ? "–" : "+"}</span>
            </summary>
            <div className="px-4 pb-4 text-zinc-300 text-sm">{item.a}</div>
          </details>
        ))}
      </div>
    </section>
  );
}

function ContactCta() {
  return (
    <section id="contact" className="mx-auto max-w-3xl px-4 md:px-6 py-14">
      <div className="rounded-3xl ring-1 p-6 text-center"
           style={{ borderColor: "rgba(255,255,255,0.12)", background: `linear-gradient(180deg, ${COLORS.indigo}33, rgba(255,255,255,0.06))`, boxShadow: `0 15px 40px ${COLORS.indigo}44` }}>
        <h3 className="text-2xl font-bold">Ready to start?</h3>
        <p className="mt-2 text-zinc-300 max-w-xl mx-auto">Tell me about your project — refs, mood, BPM/key, usage. I’ll reply with a quote and timeline.</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <a
            href="mailto:hello@xvohsomeworld.com?subject=Project%20Inquiry&body=Tell%20me%20about%20your%20project%20(refs,%20BPM/key,%20usage,%20deadline)%3A"
            className="inline-flex items-center justify-center rounded-2xl px-5 py-3 text-sm font-bold uppercase tracking-wider ring-1"
            style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.12)", background: `linear-gradient(180deg, ${COLORS.indigo}, ${COLORS.pink})` }}
          >
            Email Me
          </a>
          <a
            href="/beat-store"
            className="inline-flex items-center justify-center rounded-2xl px-5 py-3 text-sm font-bold uppercase tracking-wider ring-1"
            style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.06)" }}
          >
            Browse Beats
          </a>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/10">
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <p className="text-zinc-400 text-xs">© {new Date().getFullYear()} xvohsome — Future nostalgia.</p>
        <div className="flex items-center gap-4 text-sm">
          <a className="text-zinc-300/90 hover:text-white" href="mailto:hello@xvohsomeworld.com">hello@xvohsomeworld.com</a>
          <span className="opacity-40">·</span>
          <a className="text-zinc-300/90 hover:text-white" href="https://instagram.com">Instagram</a>
          <a className="text-zinc-300/90 hover:text-white" href="https://spotify.com">Spotify</a>
          <a className="text-zinc-300/90 hover:text-white" href="https://youtube.com">YouTube</a>
        </div>
      </div>
    </footer>
  );
}
