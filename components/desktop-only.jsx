"use client";

import { useState, useSyncExternalStore } from "react";
import Button3 from "./button-3.jsx";
import KartuMelayang from "./kartu-melayang.jsx";

// desktop = layar minimal 1024px DAN pakai mouse/trackpad
// (samain juga sama class di bawah kalau diubah)
const DESKTOP = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";

const pantau = (ubah) => {
  const media = window.matchMedia(DESKTOP);
  media.addEventListener("change", ubah);
  return () => media.removeEventListener("change", ubah);
};

// grid putus-putus + tanda plus, sama kayak About
const SUDUT = ["0%", "50%", "100%"];
const BARIS = ["0%", "25%", "50%", "75%", "100%"];

function LatarGrid() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-6">
      {SUDUT.map((left) => (
        <span
          key={left}
          className="absolute inset-y-0 border-l border-dashed border-primary/20"
          style={{ left }}
        />
      ))}
      {BARIS.map((top) => (
        <span
          key={top}
          className="absolute inset-x-0 border-t border-dashed border-primary/20"
          style={{ top }}
        />
      ))}
      {SUDUT.map((left) =>
        BARIS.map((top) => (
          <span
            key={`${left}-${top}`}
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2"
            style={{ left, top }}
          >
            <span className="absolute left-0 top-1/2 h-px w-full bg-primary/60" />
            <span className="absolute left-1/2 top-0 h-full w-px bg-primary/60" />
          </span>
        )),
      )}
    </div>
  );
}

export default function DesktopOnly({ children }) {
  const desktop = useSyncExternalStore(
    pantau,
    () => window.matchMedia(DESKTOP).matches,
    () => true, // pas render di server
  );
  const [disalin, setDisalin] = useState(false);

  const salin = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setDisalin(true);
      setTimeout(() => setDisalin(false), 2000);
    } catch {
      // browser nolak akses clipboard, biarin aja
    }
  };

  return (
    <>
      {/* di HP/tablet isi web ga dijalanin, jadi ga berat */}
      {desktop && (
        <div className="hidden [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:contents">
          {children}
        </div>
      )}

      <div className="fixed inset-0 z-[9999] overflow-hidden bg-second3 font-poppins text-primary [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:hidden">
        <LatarGrid />
        {!desktop && <KartuMelayang otomatis={60} />}

        <div className="relative flex h-full items-center justify-center px-8">
          <div className="flex max-w-sm flex-col items-center gap-5 bg-second3/80 px-6 py-8 text-center backdrop-blur-sm">
            <h1 className="text-4xl font-extralight leading-tight">
              Dalam <span className="font-aston text-5xl">Pengembangan</span>
            </h1>
            <p className="text-sm font-extralight leading-relaxed">
              Website keren ini belum mendukung HP dan tablet. Silakan buka
              lewat laptop atau komputer ya, makasih.
            </p>
            <Button3
              text={disalin ? "Link Tersalin" : "Salin Link"}
              onClick={salin}
              className="text-primary"
            />
          </div>
        </div>
      </div>
    </>
  );
}
