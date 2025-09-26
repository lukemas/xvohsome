import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * XVOHSOME — My Music (Pages Router)
 * Umieść jako: pages/my-music.tsx
 * Wymaga TailwindCSS. Framer Motion opcjonalny (ale użyty).
 */

const PLATFORMS = [
  { name: "Spotify", href: "https://open.spotify.com/artist/your-artist" },
  { name: "Apple Music", href: "https://music.apple.com/artist/your-artist" },
  { name: "Bandcamp", href: "https://yourname.bandcamp.com" },
  { name: "YouTube", href: "https://youtube.com/@yourname" },
  { name: "SoundCloud", href: "https://soundcloud.com/yourname" },
];

const SPOTIFY_EMBED_URL =
  "https://open.spotify.com/embed/playlist/6LMvU0jjH3ddh5jxSLDjzE?utm_source=generator";

// ——— Przykładowe dane — podmień na swoje ———
type Release = {
  id: string;
  title: string;
  type: "Single" | "EP" | "Album" | string;
  year: number;
  mood: string[];
  cover: string;
  links?: Partial<
    Record<"spotify" | "bandcamp" | "apple" | "youtube" | "soundcloud", string>
  >;
};

const RELEASES: Release[] = [
  {
    id: "evo99",
    title: "evo99",
    type: "Single",
    year: 2025,
    mood: ["lofi", "techno", "retro"],
    cover:
      "https://images.unsplash.com/photo-1515191107209-c28698631303?q=80&w=1200&auto=format&fit=crop",
    links: {
      spotify: "https://open.spotify.com/track/xxx",
      bandcamp: "https://yourname.bandcamp.com/track/evo99",
    },
  },
  {
    id: "you-and-me",
    title: "You and Me",
    type: "Single",
    year: 2025,
    mood: ["lofi house", "deep house", "romantic"],
    cover:
      "https://images.unsplash.com/photo-1520975916090-3105956dac38?q=80&w=1200&auto=format&fit=crop",
    links: {
      spotify: "https://open.spotify.com/track/yyy",
      bandcamp: "https://yourname.bandcamp.com/track/you-and-me",
    },
  },
  {
    id: "future-classics-ep",
    title: "Future Classics EP",
    type: "EP",
    year: 2024,
    mood: ["lofi", "electro", "analog"],
    cover:
      "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1200&auto=format&fit=crop",
    links: {
      spotify: "https://open.spotify.com/album/zzz",
      bandcamp: "https://yourname.bandcamp.com/album/future-classics",
    },
  },
];

export default function MyMusicPage() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("All");
  const [year, setYear] = useState<number | "All">("All");

  const moods = useMemo(
    () => Array.from(new Set(RELEASES.flatMap((r) => r.mood))).sort(),
    []
  );
  const years = useMemo(
    () =>
      Array.from(new Set(RELEASES.map((r) => r.year))).sort((a, b) => b - a),
    []
  );

  const filtered = useMemo(() => {
    return RELEASES.filter((r) => {
      const q = query.trim().toLowerCase();
      const matchesQuery = q
        ? r.title.toLowerCase().includes(q) ||
          r.mood.some((m) => m.toLowerCase().includes(q))
        : true;
      const matchesMood = filter === "All" ? true : r.mood.includes(filter);
      const matchesYear = year === "All" ? true : r.year === year;
      return matchesQuery && matchesMood && matchesYear;
    });
  }, [query, filter, year]);

  return (
    <div className="min-h-screen bg-[#05050A] text-zinc-100">
      <Header />

      {/* Platformy */}
      <section className="mx-auto max-w-7xl px-4 md:px-6 pt-8">
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map((p) => (
            <a
              key={p.name}
              href={p.href}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
            >
              {p.name}
            </a>
          ))}
        </div>
      </section>

      {/* Wyróżniona playlista + ostatnie wydanie */}
      <section className="mx-auto max-w-7xl px-4 md:px-6 py-10 grid lg:grid-cols-2 gap-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="rounded-3xl ring-1 ring-white/15 bg-gradient-to-br from-zinc-950 to-zinc-900 overflow-hidden"
        >
          <div className="p-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-wide">
              Featured Playlist
            </h2>
            <span className="text-xs text-zinc-400 uppercase tracking-widest">
              xvohsome.fm
            </span>
          </div>
          <div className="px-5 pb-5">
            <div className="w-full overflow-hidden rounded-2xl ring-1 ring-white/10 bg-black/50">
              <iframe
                className="w-full h-[560px] md:h-[720px]"
                src={SPOTIFY_EMBED_URL}
                loading="lazy"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.5 }}
          className="rounded-3xl ring-1 ring-white/15 bg-gradient-to-br from-zinc-950 to-zinc-900 overflow-hidden"
        >
          <div className="p-5">
            <h2 className="text-lg font-semibold tracking-wide">
              Latest Release
            </h2>
            <p className="text-zinc-400 text-sm">Fresh out the vault</p>
          </div>
          <LatestReleaseCard r={RELEASES[0]} />
        </motion.div>
      </section>

      {/* Filtry */}
      <section className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="rounded-2xl ring-1 ring-white/15 bg-white/5 p-4 flex flex-col lg:flex-row gap-3 items-start lg:items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            <FilterChip
              label="All"
              active={filter === "All"}
              onClick={() => setFilter("All")}
            />
            {moods.map((m) => (
              <FilterChip
                key={m}
                label={m}
                active={filter === m}
                onClick={() => setFilter(m)}
              />
            ))}
          </div>
          <div className="flex gap-2 items-center">
            <select
              value={year}
              onChange={(e) =>
                setYear(e.target.value === "All" ? "All" : Number(e.target.value))
              }
              className="bg-black/40 ring-1 ring-white/15 rounded-xl px-3 py-2 text-sm"
            >
              <option value="All">All years</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tracks, moods, titles…"
              className="bg-black/40 ring-1 ring-white/15 rounded-xl px-3 py-2 text-sm w-60"
            />
          </div>
        </div>
      </section>

      {/* Siatka wydawnictw */}
      <section className="mx-auto max-w-7xl px-4 md:px-6 py-10">
        <AnimatePresence mode="popLayout">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((r) => (
              <motion.div
                key={r.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <ReleaseCard r={r} />
              </motion.div>
            ))}
          </div>
          {filtered.length === 0 && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center text-zinc-400"
            >
              Nothing found. Try a different mood or year.
            </motion.p>
          )}
        </AnimatePresence>
      </section>

      {/* Video / Live (opcjonalnie) */}
      <section className="mx-auto max-w-7xl px-4 md:px-6 pb-16">
        <div className="rounded-3xl ring-1 ring-white/15 bg-gradient-to-br from-zinc-950 to-zinc-900 overflow-hidden">
          <div className="p-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-wide">Live Session</h2>
            <span className="text-xs text-zinc-400 uppercase tracking-widest">
              studio
            </span>
          </div>
          <div className="px-5 pb-5">
            <div className="aspect-video w-full overflow-hidden rounded-2xl ring-1 ring-white/10 bg-black">
              {/* Podmień na swój embed YouTube */}
              <iframe
                className="w-full h-full"
                src="https://www.youtube.com/embed/dQw4w9WgXcQ"
                title="YouTube video player"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

/* ——— Komponenty pomocnicze ——— */

function Header() {
  return (
    <header className="border-b border-white/10 bg-black/30 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-8">
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-3xl md:text-5xl font-extrabold leading-tight"
          style={{ textShadow: "0 0 24px rgba(167,139,250,.35)" }}
        >
          My Music
        </motion.h1>
        <p className="mt-2 text-zinc-400 max-w-2xl">
          A living archive of singles, EPs and collaborations. Filter by mood, year and more.
        </p>
      </div>
    </header>
  );
}

function LatestReleaseCard({ r }: { r: Release }) {
  return (
    <div className="px-5 pb-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-1">
          <img
            src={r.cover}
            alt={r.title}
            className="w-full aspect-square object-cover rounded-2xl ring-1 ring-white/10"
          />
        </div>
        <div className="sm:col-span-2 flex flex-col">
          <h3 className="text-xl font-semibold">{r.title}</h3>
          <p className="text-sm text-zinc-400">
            {r.type} · {r.year}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {r.mood.map((m) => (
              <span
                key={m}
                className="text-xs rounded-full px-2 py-1 bg-white/5 ring-1 ring-white/10"
              >
                {m}
              </span>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {r.links?.spotify && <Button href={r.links.spotify}>Play on Spotify</Button>}
            {r.links?.bandcamp && (
              <Button variant="ghost" href={r.links.bandcamp}>
                Buy on Bandcamp
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReleaseCard({ r }: { r: Release }) {
  return (
    <div className="rounded-3xl overflow-hidden bg-gradient-to-br from-zinc-950 to-zinc-900 ring-1 ring-white/15 group">
      <div className="relative">
        <img src={r.cover} alt={r.title} className="w-full aspect-square object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-30% via-transparent opacity-0 group-hover:opacity-100 transition" />
        <div className="absolute bottom-0 p-4 opacity-0 group-hover:opacity-100 transition">
          <div className="flex gap-2 flex-wrap">
            {r.mood.map((m) => (
              <span
                key={m}
                className="text-[10px] rounded-full px-2 py-1 bg-white/10 ring-1 ring-white/10"
              >
                {m}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-semibold leading-tight">{r.title}</h3>
            <p className="text-xs text-zinc-400">
              {r.type} · {r.year}
            </p>
          </div>
          <div className="flex gap-2">
            {r.links?.spotify && <IconLink label="Spotify" href={r.links.spotify} />}
            {r.links?.bandcamp && <IconLink label="Bandcamp" href={r.links.bandcamp} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs ring-1 transition ${
        active ? "bg-indigo-600/40 ring-indigo-400/50" : "bg-white/5 ring-white/10 hover:bg-white/10"
      }`}
    >
      {label}
    </button>
  );
}

function Button({
  href,
  children,
  variant = "solid",
}: {
  href: string;
  children: any;
  variant?: "solid" | "ghost";
}) {
  const base = "px-4 py-2 rounded-xl text-sm font-medium ring-1 transition";
  const styles =
    variant === "ghost"
      ? "bg-white/5 ring-white/10 hover:bg-white/10"
      : "bg-white text-black ring-white/10 hover:bg-white/90";
  return (
    <a href={href} className={`${base} ${styles}`}>
      {children}
    </a>
  );
}

function IconLink({ label, href }: { label: string; href: string }) {
  return (
    <a
      href={href}
      className="text-xs text-zinc-300 hover:text-white underline underline-offset-4"
    >
      {label}
    </a>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/10">
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <p className="text-zinc-400 text-xs">
          © {new Date().getFullYear()} xvohsome — Future nostalgia.
        </p>
        <div className="flex items-center gap-4 text-sm">
          <a
            className="text-zinc-300/90 hover:text-white"
            href="mailto:hello@xvohsomeworld.com"
          >
            hello@xvohsomeworld.com
          </a>
          <span className="opacity-40">·</span>
          <a className="text-zinc-300/90 hover:text-white" href="https://instagram.com">
            Instagram
          </a>
          <a className="text-zinc-300/90 hover:text-white" href="https://spotify.com">
            Spotify
          </a>
          <a className="text-zinc-300/90 hover:text-white" href="https://youtube.com">
            YouTube
          </a>
        </div>
      </div>
    </footer>
  );
}
