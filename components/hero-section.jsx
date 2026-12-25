"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image.js";
import FotoUlat from "./foto-ulat.jsx";
import MotionBlur from "./motion-blur.jsx";

// ===== bola mata (px) =====
// posisi mata, dalam % dari TINGGI foto
const MATA = [
  { x: -5.8, y: 33.2 }, // kiri: x dari tengah, y dari atas
  { x: 5.5, y: 33.1 }, // kanan
];
const UKURAN_MATA = 1.9;
const GERAK_X = 40; // % dari ukuran mata
const GERAK_Y = 20;
const JARAK_MENTOK = 300;

const gerakMata = {
  transform: `translate(calc(var(--ex, 0) * ${GERAK_X}%), calc(var(--ey, 0) * ${GERAK_Y}%))`,
};
// ===== parallax =====
// x, y = gerak maksimal ikut mouse (px)
// scroll = positif: tertinggal (terasa jauh), negatif: lebih cepat (terasa dekat)
const BELAKANG = { x: -30, y: -20, scroll: 0.4 };
const BLOK = { x: 18, y: 12, scroll: 0.08 };
const FOTO = { x: -12, y: -8, scroll: 0.2 };
const TULISAN = { x: 30, y: 16, scroll: -0.15 };
const HALUS = 0.08; // makin kecil makin lembut

// ===== intro (detik) =====
const INTRO = {
  putih: { mulai: 0.2, jeda: 0.1 }, // 6 kotak putih
  foto: 0.9, // chrome + ulat dari bawah
  depan: { mulai: 1.5, jeda: 0.06 }, // 16 kotak depan
  judul: 2.3, // scramble
};

// posisi kotak putih di grid 6x5 (desktop)
const KOTAK_PUTIH = [
  { baris: 1, kolom: 2 },
  { baris: 1, kolom: 3 },
  { baris: 1, kolom: 4 },
  { baris: 1, kolom: 5 },
  { baris: 2, kolom: 3 },
  { baris: 2, kolom: 4 },
  { baris: 3, kolom: 6 },
  { baris: 4, kolom: 1 },
];

// posisi di HP, cuma 4 kotak yang tampil
const KOTAK_HP = [
  "col-start-2 row-start-1",
  "col-start-4 row-start-3",
  "col-start-1 row-start-4",
];

const CSS_INTRO = `
  @keyframes intro-kotak {
    from { opacity: 0; transform: scale(0.6); }
  }
@keyframes intro-naik {
  from { transform: translateY(var(--dari, 100%)); }
}
  /* "backwards": setelah selesai, style balik normal (mix-blend & blur aman) */
  .intro-kotak {
    animation: intro-kotak 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
  }
  .intro-naik {
    animation: intro-naik 1.1s cubic-bezier(0.16, 1, 0.3, 1) backwards;
  }
  /* tahan semua sampai foto kemuat */
  [data-siap="false"] .intro-kotak,
  [data-siap="false"] .intro-naik {
    animation-play-state: paused;
  }
  @media (prefers-reduced-motion: reduce) {
    .intro-kotak, .intro-naik { animation: none; }
  }
`;

const clamp = (n) => Math.max(-1, Math.min(1, n));

const lapis = ({ x, y, scroll }) => ({
  transform: `translate3d(calc(var(--mx, 0) * ${x}px), calc(var(--my, 0) * ${y}px + var(--sy, 0) * ${scroll}px), 0)`,
});

export default function HeroSection() {
  const heroRef = useRef(null);
  const kotakRef = useRef(null);
  const [rasio, setRasio] = useState(0);
  const [gagal, setGagal] = useState(false);
  const siap = rasio > 0 || gagal;

  useEffect(() => {
    // HP: parallax dimatiin biar enteng
    if (
      window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)")
        .matches
    )
      return;

    const hero = heroRef.current;
    const target = { mx: 0, my: 0 };
    const kini = { mx: 0, my: 0 };
    let frame = 0;

    const animasi = () => {
      kini.mx += (target.mx - kini.mx) * HALUS;
      kini.my += (target.my - kini.my) * HALUS;
      hero.style.setProperty("--mx", kini.mx);
      hero.style.setProperty("--my", kini.my);

      const belum =
        Math.abs(target.mx - kini.mx) + Math.abs(target.my - kini.my) > 0.001;
      frame = belum ? requestAnimationFrame(animasi) : 0;
    };

    const gerak = (e) => {
      target.mx = clamp((e.clientX / window.innerWidth) * 2 - 1);
      target.my = clamp((e.clientY / window.innerHeight) * 2 - 1);
      if (!frame) frame = requestAnimationFrame(animasi);

      const k = kotakRef.current?.getBoundingClientRect();
      if (!k) return;
      hero.style.setProperty(
        "--ex",
        clamp((e.clientX - (k.left + k.width / 2)) / JARAK_MENTOK),
      );
      hero.style.setProperty(
        "--ey",
        clamp((e.clientY - (k.top + k.height * 0.332)) / JARAK_MENTOK),
      );
    };

    const gulir = () => {
      hero.style.setProperty(
        "--sy",
        Math.min(window.scrollY, hero.offsetHeight),
      );
    };

    gulir();
    window.addEventListener("pointermove", gerak);
    window.addEventListener("scroll", gulir, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", gerak);
      window.removeEventListener("scroll", gulir);
    };
  }, []);

  return (
    <div
      ref={heroRef}
      data-siap={siap}
      className="w-full h-dvh bg-primary relative overflow-hidden"
    >
      <style>{CSS_INTRO}</style>
      <svg className="absolute w-0 h-0" aria-hidden="true">
        <filter
          id="motion-blur"
          x="0"
          y="0"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          {/* angka pertama = blur horizontal, kedua = vertikal */}
          <feGaussianBlur stdDeviation="30 5" edgeMode="duplicate" />
        </filter>
      </svg>
      {/* 1. paling belakang */}
      <div
        data-blur="bg"
        className="absolute -inset-10 grid grid-cols-4 grid-rows-6 md:grid-cols-6 md:grid-rows-5 z-0"
        style={lapis(BELAKANG)}
      >
        {KOTAK_PUTIH.map((k, i) => (
          <div
            key={i}
            className={`intro-kotak bg-second3 md:[grid-row-start:var(--r)] md:[grid-column-start:var(--c)] ${KOTAK_HP[i] ?? "max-md:hidden"}`}
            style={{
              "--r": k.baris,
              "--c": k.kolom,
              animationDelay: `${INTRO.putih.mulai + i * INTRO.putih.jeda}s`,
            }}
          />
        ))}
      </div>
      {/* 2. foto + mask + mata */}
      <div
        data-blur="foto"
        className="absolute inset-0 z-10"
        style={lapis(FOTO)}
      >
        {/* dibungkus lagi biar animasi ga nabrak transform parallax */}
        <div
          className="intro-naik absolute inset-0 max-md:origin-bottom max-md:scale-125"
          style={{ animationDelay: `${INTRO.foto}s` }}
        >
          <Image
            alt="aliyyul munif"
            src="/assets/munif-chrome.webp"
            fill
            priority
            onLoad={(e) =>
              setRasio(e.target.naturalWidth / e.target.naturalHeight)
            }
            onError={() => setGagal(true)}
            className="object-contain object-bottom z-10"
          />
          <FotoUlat src="/assets/munif.png" />

          <div className="absolute inset-0 [container-type:size]">
            <div
              ref={kotakRef}
              className="absolute bottom-0 left-1/2 -translate-x-1/2"
              style={{
                aspectRatio: rasio || 1,
                width: `min(100cqw, ${100 * (rasio || 1)}cqh)`,
                visibility: rasio ? "visible" : "hidden",
              }}
            >
              {MATA.map((m, i) => (
                <div
                  key={i}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${50 + m.x / (rasio || 1)}%`,
                    top: `${m.y}%`,
                    width: `${UKURAN_MATA / (rasio || 1)}%`,
                  }}
                >
                  {/* putih mata */}
                  <span className="absolute left-1/2 top-1/2 h-[180%] w-[260%] -translate-x-1/2 -translate-y-1/2 bg-white" />
                  <Image
                    alt=""
                    src="/assets/mata.webp"
                    width={15}
                    height={15}
                    className="relative w-full h-auto"
                    style={gerakMata}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* 3. blok blur */}
      <div
        className="absolute -inset-8 z-20 grid grid-cols-4 grid-rows-4 pointer-events-none border-t border-l border-second3/10"
        style={lapis(BLOK)}
      >
        {Array.from({ length: 16 }, (_, i) => (
          <div
            key={i}
            className={`intro-kotak border-r border-b border-second3/10 ${
              [1, 2, 5, 8, 11, 12, 14, 15].includes(i + 1)
                ? "relative motion noise"
                : ""
            } ${[2, 5, 11, 12, 15].includes(i + 1) ? "max-md:invisible" : ""}`}
            style={{
              animationDelay: `${INTRO.depan.mulai + i * INTRO.depan.jeda}s`,
            }}
          >
            {i + 1 === 5 && (
              <p
                data-blur="teks1"
                className="relative z-10 flex h-full flex-col justify-center pl-20 text-second3 font-poppins font-light leading-none  mix-blend-difference"
              >
                <span>WHERE VISION</span>
                <span>
                  BECOMES{" "}
                  <span className="font-aston text-4xl  leading-[0.3]">
                    Form
                  </span>
                </span>
              </p>
            )}
            {i + 1 === 12 && (
              <p
                data-blur="teks2"
                className="relative z-10 flex h-full flex-col justify-center pl-10 text-second3 font-poppins font-light leading-none  mix-blend-difference"
              >
                <span>
                  WEBSITE{" "}
                  <span className="font-aston text-4xl  leading-[0.6]">
                    Developer
                  </span>
                </span>
              </p>
            )}
          </div>
        ))}
      </div>
      {/* teks khusus HP */}
      <div className="absolute inset-0 z-30 pointer-events-none font-poppins font-light leading-none text-second3 mix-blend-difference md:hidden">
        <p className="absolute left-6 top-24">
          <span className="block">WHERE VISION</span>
          BECOMES{" "}
          <span className="font-aston text-4xl leading-[0.3]">Form</span>
        </p>
        <p className="absolute right-6 top-48">
          WEBSITE{" "}
          <span className="font-aston text-4xl leading-[0.6]">Developer</span>
        </p>
      </div>
      {/* 4. tulisan */}
      <h1
        data-blur="judul"
        className="absolute inset-x-0 bottom-10 z-30 flex justify-center text-[6rem] font-aston mix-blend-difference text-second3 max-md:bottom-6 max-md:text-[15vw]"
        style={lapis(TULISAN)}
      >
        <span
          className="intro-naik inline-block"
          style={{
            "--dari": "calc(100% + 4rem)",
            animationDelay: `${INTRO.judul}s`,
          }}
        >
          Alymnf
        </span>
      </h1>
    </div>
  );
}
