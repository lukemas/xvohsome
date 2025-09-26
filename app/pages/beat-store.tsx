"use client";

import { useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * XVOHSOME — Beat Store
 *
 * Drop into: app/beat-store/page.tsx  (Next.js App Router)
 * or        : pages/beat-store.tsx     (Pages Router)
 *
 * TailwindCSS required. Framer Motion optional (used for subtle animations).
 * Replace BEATS with your data (audio URLs, covers, prices). No backend/payment wiring here —
 * but the UI includes a cart panel ready to hook up to Stripe/PayPal later.
 */

const COLORS = {
  night: "#0A0A0A",
  indigo: "#6333DC",
  white: "#FFFFFF",
  pink: "#927BA4",
};

// ——— Sample catalog (replace!) ———
export type Beat = {
  id: string;
  title: string;
  bpm: number;
  key: string;
  mood: string[]; // e.g. ["lofi", "house"]
  genre: string; // e.g. "Lo‑fi House"
  price: number; // base price for MP3/WAV (non‑exclusive)
  exclusivePrice?: number; // optional
  cover: string; // image url
  audio: string; // audio preview url (mp3)
  tags?: string[];
  date: string; // ISO date for sorting newest
};

const BEATS: Beat[] = [
  {
    id: "ltnight-001",
    title: "lattenight",
    bpm: 124,
    key: "Am",
    mood: ["lofi", "deep", "nostalgic"],
    genre: "Lo‑fi House",
    price: 29,
    exclusivePrice: 299,
    cover:
      "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?q=80&w=1200&auto=format&fit=crop",
    audio:
      "https://cdn.pixabay.com/download/audio/2022/03/15/audio_6f0db1a2d1.mp3?filename=lofi-study-112191.mp3",
    tags: ["warm", "vinyl", "tape"],
    date: "2025-03-12",
  },
  {
    id: "evrtime-002",
    title: "everytime",
    bpm: 122,
    key: "Gm",
    mood: ["lofi", "house", "dreamy"],
    genre: "Deep House",
    price: 34,
    exclusivePrice: 349,
    cover:
      "https://images.unsplash.com/photo-1506157786151-b8491531f063?q=80&w=1200&auto=format&fit=crop",
    audio:
      "https://cdn.pixabay.com/download/audio/2022/10/19/audio_34b4c1d7a3.mp3?filename=deep-ambient-124008.mp3",
    tags: ["pads", "dust", "soft-kick"],
    date: "2025-02-02",
  },
  {
    id: "tellme-003",
    title: "tell me what u need",
    bpm: 126,
    key: "Em",
    mood: ["electro", "lofi", "drive"],
    genre: "Electro",
    price: 39,
    exclusivePrice: 399,
    cover:
      "https://images.unsplash.com/photo-1526498460520-4c246339dccb?q=80&w=1200&auto=format&fit=crop",
    audio:
      "https://cdn.pixabay.com/download/audio/2022/03/15/audio_6f0db1a2d1.mp3?filename=lofi-study-112191.mp3",
    tags: ["808", "analog", "acid"],
    date: "2025-01-10",
  },
];

// ——— Utility helpers ———
const currency = (n: number) => `$${n.toFixed(2)}`;

export default function BeatStorePage() {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<string>("All");
  const [mood, setMood] = useState<string>("All");
  const [minBpm, setMinBpm] = useState(110);
  const [maxBpm, setMaxBpm] = useState(130);
  const [sort, setSort] = useState<string>("new");
  const [cart, setCart] = useState<{ id: string; price: number; title: string }[]>(
    []
  );
  const [openCart, setOpenCart] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);

  const genres = useMemo(
    () => ["All", ...Array.from(new Set(BEATS.map((b) => b.genre)))],
    []
  );
  const moods = useMemo(
    () => ["All", ...Array.from(new Set(BEATS.flatMap((b) => b.mood)))],
    []
  );

  const filtered = useMemo(() => {
    let res = BEATS.filter((b) => {
      const q = query.trim().toLowerCase();
      const qOK = q
        ? b.title.toLowerCase().includes(q) ||
          b.mood.some((m) => m.toLowerCase().includes(q)) ||
          b.genre.toLowerCase().includes(q)
        : true;
      const gOK = genre === "All" ? true : b.genre === genre;
      const mOK = mood === "All" ? true : b.mood.includes(mood);
      const bpmOK = b.bpm >= minBpm && b.bpm <= maxBpm;
      return qOK && gOK && mOK && bpmOK;
    });

    switch (sort) {
      case "priceAsc":
        res = res.sort((a, b) => a.price - b.price);
        break;
      case "priceDesc":
        res = res.sort((a, b) => b.price - a.price);
        break;
      case "bpmAsc":
        res = res.sort((a, b) => a.bpm - b.bpm);
        break;
      case "bpmDesc":
        res = res.sort((a, b) => b.bpm - a.bpm);
        break;
      default:
        res = res.sort((a, b) => +new Date(b.date) - +new Date(a.date));
    }

    return res;
  }, [query, genre, mood, minBpm, maxBpm, sort]);

  const total = cart.reduce((s, c) => s + c.price, 0);

  return (
    <div className="min-h-screen" style={{ backgroundColor: COLORS.night }}>
      <Header onOpenCart={() => setOpenCart(true)} cartCount={cart.length} />

      {/* Filters */}
      <section className="mx-auto max-w-7xl px-4 md:px-6 py-6">
        <div className="rounded-2xl ring-1 p-4 md:p-5 flex flex-col gap-4 md:gap-6"
          style={{ background: "rgba(255,255,255,0.05)", borderColor: "rgba(255,255,255,0.15)" }}>
          <div className="flex flex-wrap gap-3 items-center">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, mood, genre…"
              className="px-3 py-2 rounded-xl text-sm bg-black/40 ring-1"
              style={{ borderColor: "rgba(255,255,255,0.12)", color: COLORS.white }}
            />
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="px-3 py-2 rounded-xl text-sm bg-black/40 ring-1"
              style={{ borderColor: "rgba(255,255,255,0.12)", color: COLORS.white }}
            >
              {genres.map((g) => (
                <option key={g} value={g} className="bg-black">
                  {g}
                </option>
              ))}
            </select>
            <select
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              className="px-3 py-2 rounded-xl text-sm bg-black/40 ring-1"
              style={{ borderColor: "rgba(255,255,255,0.12)", color: COLORS.white }}
            >
              {moods.map((m) => (
                <option key={m} value={m} className="bg-black">
                  {m}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="px-3 py-2 rounded-xl text-sm bg-black/40 ring-1"
              style={{ borderColor: "rgba(255,255,255,0.12)", color: COLORS.white }}
            >
              <option value="new">Newest</option>
              <option value="priceAsc">Price ↑</option>
              <option value="priceDesc">Price ↓</option>
              <option value="bpmAsc">BPM ↑</option>
              <option value="bpmDesc">BPM ↓</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Range
              label={`BPM ${minBpm}–${maxBpm}`}
              min={80}
              max={150}
              value={[minBpm, maxBpm]}
              onChange={(min, max) => {
                setMinBpm(min);
                setMaxBpm(max);
              }}
            />
            <div className="ml-auto" />
            <button
              onClick={() => {
                setQuery("");
                setGenre("All");
                setMood("All");
                setMinBpm(110);
                setMaxBpm(130);
                setSort("new");
              }}
              className="px-3 py-2 rounded-xl text-sm ring-1"
              style={{ borderColor: "rgba(255,255,255,0.12)", color: COLORS.white, background: "rgba(255,255,255,0.06)" }}
            >
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* Grid */}
      <section className="mx-auto max-w-7xl px-4 md:px-6 pb-24">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((b) => (
            <BeatCard
              key={b.id}
              beat={b}
              onAdd={(price) => setCart((c) => [...c, { id: b.id, price, title: b.title }])}
              playing={previewId === b.id}
              onPlay={() => setPreviewId(b.id)}
              onStop={() => setPreviewId(null)}
            />
          ))}
        </div>
      </section>

      {/* Cart Panel */}
      <CartDrawer
        open={openCart}
        onClose={() => setOpenCart(false)}
        items={cart}
        onRemove={(i) => setCart((c) => c.filter((_, idx) => idx !== i))}
        total={total}
      />
    </div>
  );
}

function Header({ onOpenCart, cartCount }: { onOpenCart: () => void; cartCount: number }) {
  return (
    <header className="sticky top-0 z-20 backdrop-blur border-b" style={{ borderColor: "rgba(255,255,255,0.08)", background: "rgba(0,0,0,0.35)" }}>
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-wide" style={{ color: COLORS.white }}>Beat Store</h1>
        <button
          onClick={onOpenCart}
          className="relative px-4 py-2 rounded-xl text-sm ring-1"
          style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.15)", background: `linear-gradient(180deg, ${COLORS.indigo}66, ${COLORS.pink}44)` }}
        >
          View Cart
          {cartCount > 0 && (
            <span className="ml-2 inline-flex items-center justify-center text-xs px-2 py-0.5 rounded-full" style={{ background: COLORS.white, color: "#111" }}>
              {cartCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}

function BeatCard({ beat, onAdd, playing, onPlay, onStop }: { beat: Beat; onAdd: (price: number) => void; playing: boolean; onPlay: () => void; onStop: () => void }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play();
      onPlay();
    } else {
      el.pause();
      el.currentTime = 0;
      onStop();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-3xl overflow-hidden ring-1 group"
      style={{ background: "linear-gradient(135deg, #0B0B10, #141420)", borderColor: "rgba(255,255,255,0.15)" }}
    >
      <div className="relative">
        <img src={beat.cover} alt={beat.title} className="w-full aspect-square object-cover" />
        <div className="absolute left-4 top-4 rounded-full px-2 py-1 text-[10px]" style={{ background: "rgba(0,0,0,0.55)", color: COLORS.white }}>
          {beat.genre}
        </div>
      </div>
      <div className="p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold leading-tight" style={{ color: COLORS.white }}>{beat.title}</h3>
            <p className="text-xs" style={{ color: "#A6A7B8" }}>
              {beat.bpm} BPM · {beat.key}
            </p>
          </div>
          <div className="text-right">
            <div className="text-sm" style={{ color: COLORS.white }}>{currency(beat.price)}</div>
            {beat.exclusivePrice && (
              <div className="text-[11px]" style={{ color: COLORS.pink }}>Exclusive {currency(beat.exclusivePrice)}</div>
            )}
          </div>
        </div>

        {/* faux waveform */}
        <div className="h-12 w-full overflow-hidden rounded-md ring-1" style={{ borderColor: "rgba(255,255,255,0.1)", background: "linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.02))" }}>
          <WaveBars playing={playing} />
        </div>

        <audio ref={audioRef} src={beat.audio} preload="none" onEnded={onStop} />

        <div className="flex items-center gap-2">
          <button
            onClick={toggle}
            className="px-4 py-2 rounded-xl text-sm ring-1"
            style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.12)", background: playing ? `${COLORS.indigo}` : "rgba(255,255,255,0.06)" }}
          >
            {playing ? "Stop" : "Preview"}
          </button>
          <button
            onClick={() => onAdd(beat.price)}
            className="px-4 py-2 rounded-xl text-sm ring-1"
            style={{ color: "#111", borderColor: "rgba(255,255,255,0.12)", background: COLORS.white }}
          >
            Add to Cart
          </button>
          <button
            onClick={() => alert("License: MP3 (non‑exclusive) for online use up to 10k streams. WAV & Stems available on request.")}
            className="ml-auto px-3 py-2 rounded-xl text-xs ring-1"
            style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.06)" }}
          >
            License
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {beat.mood.map((m) => (
            <span key={m} className="text-[10px] rounded-full px-2 py-1 ring-1" style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.06)" }}>
              {m}
            </span>
          ))}
          {beat.tags?.map((t) => (
            <span key={t} className="text-[10px] rounded-full px-2 py-1 ring-1" style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.06)" }}>
              {t}
            </span>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function WaveBars({ playing }: { playing: boolean }) {
  const bars = new Array(40).fill(0);
  return (
    <div className="h-full w-full flex items-end gap-[2px] px-2">
      {bars.map((_, i) => (
        <motion.span
          key={i}
          className="w-[3px]" style={{ background: `linear-gradient(180deg, ${COLORS.indigo}, ${COLORS.pink})` }}
          animate={{ height: playing ? [4, 24, 8, 18, 10, 28, 6][i % 7] : 6 }}
          transition={{ repeat: Infinity, duration: 0.8 + (i % 5) * 0.1, repeatType: "reverse" }}
        />
      ))}
    </div>
  );
}

function Range({ label, min, max, value, onChange }: { label: string; min: number; max: number; value: [number, number]; onChange: (a: number, b: number) => void }) {
  const [a, b] = value;
  return (
    <div className="flex items-center gap-3 w-full md:w-auto">
      <span className="text-xs" style={{ color: "#C7C7D1" }}>{label}</span>
      <input type="range" min={min} max={max} value={a} onChange={(e) => onChange(Number(e.target.value), b)} />
      <input type="range" min={min} max={max} value={b} onChange={(e) => onChange(a, Number(e.target.value))} />
    </div>
  );
}

function CartDrawer({ open, onClose, items, onRemove, total }: { open: boolean; onClose: () => void; items: { id: string; price: number; title: string }[]; onRemove: (index: number) => void; total: number; }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ x: 360, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 360, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="fixed right-0 top-0 h-full w-[360px] z-30 ring-1 p-4 flex flex-col"
          style={{ background: "linear-gradient(135deg, #0B0B10, #141420)", borderColor: "rgba(255,255,255,0.12)" }}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-semibold" style={{ color: COLORS.white }}>Your Cart</h3>
            <button onClick={onClose} className="px-2 py-1 text-sm rounded-md ring-1" style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.12)" }}>Close</button>
          </div>

          <div className="mt-4 space-y-3 overflow-auto">
            {items.length === 0 && (
              <p className="text-sm" style={{ color: "#A6A7B8" }}>No items yet. Add a beat to the cart.</p>
            )}
            {items.map((it, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl px-3 py-2 ring-1" style={{ borderColor: "rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)" }}>
                <div>
                  <div className="text-sm" style={{ color: COLORS.white }}>{it.title}</div>
                  <div className="text-xs" style={{ color: "#A6A7B8" }}>{currency(it.price)}</div>
                </div>
                <button onClick={() => onRemove(i)} className="text-xs px-2 py-1 rounded-md ring-1" style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.12)" }}>Remove</button>
              </div>
            ))}
          </div>

          <div className="mt-auto pt-4 border-t" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm" style={{ color: "#C7C7D1" }}>Subtotal</span>
              <strong style={{ color: COLORS.white }}>{currency(total)}</strong>
            </div>
            <button
              onClick={() => alert("Proceed to checkout – here you would redirect to Stripe/PayPal.")}
              className="w-full px-4 py-3 rounded-xl text-sm ring-1"
              style={{ color: COLORS.white, borderColor: "rgba(255,255,255,0.12)", background: `linear-gradient(180deg, ${COLORS.indigo}, ${COLORS.pink})` }}
            >
              Checkout
            </button>
            <p className="mt-2 text-[11px]" style={{ color: "#8F90A1" }}>
              * Non‑exclusive license by default. Exclusive options available per beat.
            </p>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
