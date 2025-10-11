"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";

/** Paleta jak na stronie głównej */
const COLORS = {
  night: "#0A0A0A",
  indigo: "#6333DC",
  pink: "#927BA4",
  white: "#FFFFFF",
};

type Release = {
  id: string;
  title: string;
  year: number;                 // do filtrowania/sekcji
  date: string;                 // ISO (YYYY-MM-DD) do sortu w obrębie roku
  type: "Single" | "EP" | "Album" | "Live";
  cover: string;                // /images/...
  tags?: string[];
  links?: {
    spotify?: string;
    youtube?: string;
    bandcamp?: string;
    apple?: string;
  };
};

/** PRZYKŁADOWE DANE – podmień własnymi (dodawaj kolejne obiekty) */
const RELEASES: Release[] = [
  {
    id: "xv-2025-01",
    title: "Future Classics Vol. 2",
    year: 2025,
    date: "2025-09-05",
    type: "EP",
    cover: "/images/future-classics-vol2.jpg",
    tags: ["lofi house", "deep", "tape"],
    links: {
      spotify: "https://open.spotify.com/",
      youtube: "https://youtube.com/",
      bandcamp: "https://bandcamp.com/",
    },
  },
  {
    id: "xv-2025-02",
    title: "Midnight Chrome",
    year: 2025,
    date: "2025-06-21",
    type: "Single",
    cover: "/images/midnight-chrome.jpg",
    tags: ["club", "analog"],
    links: {
      spotify: "https://open.spotify.com/",
      youtube: "https://youtube.com/",
    },
  },
  {
    id: "xv-2024-01",
    title: "Neon Dust",
    year: 2024,
    date: "2024-11-10",
    type: "EP",
    cover: "/images/neon-dust.jpg",
    tags: ["lofi", "deep"],
    links: {
      spotify: "https://open.spotify.com/",
      youtube: "https://youtube.com/",
      bandcamp: "https://bandcamp.com/",
    },
  },
  {
    id: "xv-2024-02",
    title: "Dial-Up Dreams",
    year: 2024,
    date: "2024-05-03",
    type: "Single",
    cover: "/images/dialup-dreams.jpg",
    tags: ["y2k", "retro-future"],
    links: {
      spotify: "https://open.spotify.com/",
    },
  },
];

export default function MyMusicPage() {
  const [yearFilter, setYearFilter] = useState<number | "ALL">("ALL");

  // Lata dostępne w danych (posortowane malejąco)
  const years = useMemo(
    () =>
      Array.from(new Set(RELEASES.map((r) => r.year))).sort((a, b) => b - a),
    []
  );

  // Filtr + grupowanie po roku; sekcje malejąco
  const sections = useMemo(() => {
    const source =
      yearFilter === "ALL"
        ? RELEASES
        : RELEASES.filter((r) => r.year === yearFilter);

    // posortuj globalnie malejąco rok, a w środku roku — po dacie malejąco
    const grouped = new Map<number, Release[]>();
    for (const r of source) {
      if (!grouped.has(r.year)) grouped.set(r.year, []);
      grouped.get(r.year)!.push(r);
    }
    const sortedYears = Array.from(grouped.keys()).sort((a, b) => b - a);
    return sortedYears.map((y) => {
      const items = grouped
        .get(y)!
        .slice()
        .sort((a, b) => +new Date(b.date) - +new Date(a.date));
      return { year: y, items };
    });
  }, [yearFilter]);

  return (
    <main
      className="min-h-screen"
      style={{ backgroundColor: COLORS.night, color: COLORS.white }}
    >
      {/* Header */}
      <header className="border-b border-white/10 bg-black/30 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 md:px-6 py-8">
          <h1
            className="text-3xl md:text-5xl font-extrabold leading-tight"
            style={{ textShadow: "0 0 24px rgba(146,123,164,.35)" }}
          >
            My Music
          </h1>
          <p className="mt-2 text-zinc-400 max-w-2xl">
            Kafelki z wydaniami, filtrowanie po roku, najnowsze na górze.
          </p>
        </div>
      </header>

      {/* Filtr po roku */}
      <section className="mx-auto max-w-7xl px-4 md:px-6 py-6">
        <div className="flex flex-wrap items-center gap-2">
          <FilterChip
            active={yearFilter === "ALL"}
            onClick={() => setYearFilter("ALL")}
          >
            Wszystko
          </FilterChip>
          {years.map((y) => (
            <FilterChip
              key={y}
              active={yearFilter === y}
              onClick={() => setYearFilter(y)}
            >
              {y}
            </FilterChip>
          ))}
          <div className="ml-auto text-xs text-zinc-500">
            Razem: {RELEASES.length}
          </div>
        </div>
      </section>

      {/* Sekcje rocznikowe */}
      <section className="mx-auto max-w-7xl px-4 md:px-6 pb-16">
        {sections.map(({ year, items }) => (
          <YearSection key={year} year={year} items={items} />
        ))}

        {/* Brak wyników */}
        {sections.length === 0 && (
          <p className="text-zinc-400">Brak wydań dla wybranego filtra.</p>
        )}
      </section>
    </main>
  );
}

/* ---------- UI elementy ---------- */

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-2 rounded-xl text-xs font-semibold uppercase tracking-widest ring-1 transition"
      style={{
        color: active ? COLORS.white : "#D5D6DF",
        borderColor: "rgba(255,255,255,0.15)",
        background: active
          ? `linear-gradient(180deg, ${COLORS.indigo}, ${COLORS.pink})`
          : "rgba(255,255,255,0.06)",
        boxShadow: active ? `0 8px 18px ${COLORS.indigo}55` : "none",
      }}
    >
      {children}
    </button>
  );
}

function YearSection({ year, items }: { year: number; items: Release[] }) {
  return (
    <div className="mb-10">
      <div className="flex items-center justify-between mb-4">
        <h2
          className="text-xl md:text-2xl font-bold"
          style={{ textShadow: "0 0 12px rgba(99,51,220,.35)" }}
          id={`year-${year}`}
        >
          {year}
        </h2>
        <Link
          href={`#year-${year}`}
          className="text-xs text-zinc-400 hover:text-zinc-200"
        >
          #link
        </Link>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {items.map((r, idx) => (
          <motion.div
            key={r.id}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.35, delay: idx * 0.03 }}
          >
            <ReleaseCard release={r} />
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function ReleaseCard({ release }: { release: Release }) {
  return (
    <div
      className="rounded-3xl overflow-hidden ring-1 shadow-[0_14px_40px_rgba(0,0,0,.45)]"
      style={{
        borderColor: "rgba(255,255,255,0.15)",
        background: "linear-gradient(135deg, #0B0B10, #141420)",
      }}
    >
      <div className="relative">
        <img
          src={release.cover}
          alt={release.title}
          className="w-full aspect-square object-cover"
        />
        <span className="absolute left-3 top-3 text-[11px] px-2 py-1 rounded-full ring-1"
          style={{
            background: "rgba(0,0,0,0.55)",
            color: COLORS.white,
            borderColor: "rgba(255,255,255,0.2)",
          }}>
          {release.type}
        </span>
      </div>
      <div className="p-4">
        <h3 className="font-semibold leading-tight">{release.title}</h3>
        <p className="text-xs text-zinc-400 mt-0.5">
          {release.year} • {new Date(release.date).toLocaleDateString()}
        </p>

        {release.tags && release.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {release.tags.map((t) => (
              <span
                key={t}
                className="text-[10px] rounded-full px-2 py-1 ring-1"
                style={{
                  color: COLORS.white,
                  borderColor: "rgba(255,255,255,0.12)",
                  background: "rgba(255,255,255,0.06)",
                }}
              >
                {t}
              </span>
            ))}
          </div>
        )}

        {/* Linki platform */}
        <div className="mt-4 flex items-center gap-2">
          {release.links?.spotify && (
            <PlatLink href={release.links.spotify}>Spotify</PlatLink>
          )}
          {release.links?.youtube && (
            <PlatLink href={release.links.youtube}>YouTube</PlatLink>
          )}
          {release.links?.bandcamp && (
            <PlatLink href={release.links.bandcamp}>Bandcamp</PlatLink>
          )}
          {release.links?.apple && (
            <PlatLink href={release.links.apple}>Apple</PlatLink>
          )}
        </div>
      </div>
    </div>
  );
}

function PlatLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      className="px-3 py-1.5 rounded-xl text-xs ring-1"
      style={{
        color: COLORS.white,
        borderColor: "rgba(255,255,255,0.12)",
        background: "rgba(255,255,255,0.06)",
      }}
    >
      {children}
    </a>
  );
}
