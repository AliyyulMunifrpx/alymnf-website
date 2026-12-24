"use client";

import { useSyncExternalStore } from "react";

// desktop = layar minimal 1024px DAN pakai mouse/trackpad
// (samain juga sama class di bawah kalau diubah)
const DESKTOP = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";

const pantau = (ubah) => {
  const media = window.matchMedia(DESKTOP);
  media.addEventListener("change", ubah);
  return () => media.removeEventListener("change", ubah);
};

export default function DesktopOnly({ children }) {
  const desktop = useSyncExternalStore(
    pantau,
    () => window.matchMedia(DESKTOP).matches,
    () => true, // pas render di server
  );

  return (
    <>
      {/* di HP/tablet isi web ga dijalanin, jadi ga berat */}
      {desktop && (
        <div className="hidden [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:contents">
          {children}
        </div>
      )}

      <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-4 bg-primary px-8 text-center font-poppins text-white [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:hidden">
        <h1 className="text-3xl font-semibold">Dalam Pengembangan</h1>
        <p className="max-w-sm text-base font-extralight">
          Website keren ini belum mendukung HP dan tablet. Silakan buka lewat
          laptop atau komputer ya, makasih.
        </p>
      </div>
    </>
  );
}
