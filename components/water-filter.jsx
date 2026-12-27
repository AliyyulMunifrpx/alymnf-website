"use client";

import { useEffect, useRef } from "react";

// ===== ATUR GELOMBANG =====
const KUAT_BG = 10; // seberapa bengkok background (px)
const KUAT_TEKS = 8; // seberapa bengkok teks (px)
const KECEPATAN = 1; // 2 = dua kali lebih cepat, 0 = diam
const RAPAT_X = 0.008; // makin besar, gelombang makin rapat ke samping
const RAPAT_Y = 0.002; // makin besar, gelombang makin rapat ke bawah
const AYUNAN = 1; // seberapa berubah-ubah bentuk gelombangnya

// ===== ATUR SEBARAN WARNA =====
const SEBAR_BG = 30; // seberapa jauh merah & biru nyebar di background, 0 = mati
const SEBAR_TEKS = 12; // sama, buat teks
const SEBAR_DASAR = 0.15; // sisa sebaran waktu lagi "tenang" (0 sampai 1)
const SERING = 0.9; // makin besar, sebaran warnanya makin sering muncul

const FILTER = [
  { id: "air", kuat: KUAT_BG, sebar: SEBAR_BG },
  { id: "air-teks", kuat: KUAT_TEKS, sebar: SEBAR_TEKS },
];

// ambil satu warna aja dari gambar
const KANAL = {
  merah: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
  hijau: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
  biru: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
};

// merah dibengkokin lebih jauh, biru lebih dekat, hijau tetap.
// jadi warnanya cuma keluar di bagian yang lagi dibelokin
const ARAH = [
  { warna: "merah", arah: 1 },
  { warna: "hijau", arah: 0 },
  { warna: "biru", arah: -1 },
];

export default function WaterFilter() {
  const ref = useRef(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const svg = ref.current;
    const noise = svg.querySelectorAll("feTurbulence");
    const filter = svg.querySelectorAll("filter");
    let frame;
    let terakhir = 0;

    const gerak = (ms) => {
      frame = requestAnimationFrame(gerak);
      if (ms - terakhir < 33) return; // cukup 30 fps, filter ini lumayan berat
      terakhir = ms;

      const t = (ms / 1000) * KECEPATAN;
      const x = RAPAT_X + Math.sin(t * 0.7) * 0.0015 * AYUNAN;
      const y = Math.max(
        0.0005,
        RAPAT_Y * 1.75 + Math.cos(t * 0.9) * 0.0025 * AYUNAN,
      );
      noise.forEach((n) => n.setAttribute("baseFrequency", `${x} ${y}`));

      // naik turun halus: kadang warnanya nyebar, kadang hampir hilang
      const puncak = Math.max(0, Math.sin((ms / 1000) * SERING)) ** 3;
      const k = SEBAR_DASAR + (1 - SEBAR_DASAR) * puncak;

      filter.forEach((f, i) => {
        const { kuat, sebar } = FILTER[i];
        f.querySelectorAll("feDisplacementMap").forEach((n, j) =>
          n.setAttribute("scale", kuat + ARAH[j].arah * sebar * k),
        );
      });
    };
    frame = requestAnimationFrame(gerak);

    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <svg ref={ref} aria-hidden="true" width="0" height="0" className="absolute">
      {FILTER.map(({ id, kuat, sebar }) => (
        <filter key={id} id={id} colorInterpolationFilters="sRGB">
          <feTurbulence
            type="fractalNoise"
            baseFrequency={`${RAPAT_X} ${RAPAT_Y}`}
            numOctaves="2"
            seed="4"
            result="noise"
          />
          {ARAH.map(({ warna, arah }) => (
            <feDisplacementMap
              key={warna}
              in="SourceGraphic"
              in2="noise"
              scale={kuat + arah * sebar * SEBAR_DASAR}
              xChannelSelector="R"
              yChannelSelector="G"
              result={`bengkok-${warna}`}
            />
          ))}
          {ARAH.map(({ warna }) => (
            <feColorMatrix
              key={warna}
              in={`bengkok-${warna}`}
              values={KANAL[warna]}
              result={warna}
            />
          ))}
          <feBlend in="merah" in2="hijau" mode="screen" result="mh" />
          <feBlend in="mh" in2="biru" mode="screen" />
        </filter>
      ))}
    </svg>
  );
}
