"use client";

import { useEffect, useRef } from "react";

// ===== ATUR DI SINI =====
const RADIUS = 150; // jangkauan distorsi (px)
const INTI = 16; // kehalusan di titik tengah (px)
const MASSA = 38; // makin besar, makin kuat ketarik
const PUTAR = 1.4; // pusaran (radian), 0 = ga muter
const LEMBUT = 0.18; // 1 = nempel di mouse, kecil = makin berat
const DIAM = 200; // diam selama ini (ms) baru efeknya hilang
const MUNCUL = { kaku: 180, redam: 26 }; // muncul halus
const HILANG = { kaku: 220, redam: 8 }; // hilang mantul, redam kecil = makin mantul

const D = RADIUS * 2;

// peta distorsi: tiap pixel nyimpen "ambil gambar dari geser sejauh apa"
// merah = geser x, hijau = geser y
function petaLubang() {
  const geser = new Float32Array(D * D * 2);
  let maks = 1;
  for (let y = 0; y < D; y++) {
    for (let x = 0; x < D; x++) {
      const px = x + 0.5 - RADIUS;
      const py = y + 0.5 - RADIUS;
      const r = Math.hypot(px, py);
      if (r >= RADIUS || r === 0) continue; // di luar radius: ga diapa-apain
      const n = r / RADIUS;
      // rumus lensa gravitasi, dipudarkan ke 0 di tepi
      const rs =
        r - ((MASSA * MASSA * r) / (r * r + INTI * INTI)) * (1 - n * n) ** 2;
      const a = PUTAR * (1 - n) ** 2;
      const ux = px / r;
      const uy = py / r;
      const i = (y * D + x) * 2;
      geser[i] = (ux * Math.cos(a) - uy * Math.sin(a)) * rs - px;
      geser[i + 1] = (ux * Math.sin(a) + uy * Math.cos(a)) * rs - py;
      maks = Math.max(maks, Math.abs(geser[i]), Math.abs(geser[i + 1]));
    }
  }

  const skala = maks * 2;
  const c = document.createElement("canvas");
  c.width = c.height = D;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(D, D);
  for (let p = 0; p < D * D; p++) {
    img.data[p * 4] = Math.round((geser[p * 2] / skala + 0.5) * 255);
    img.data[p * 4 + 1] = Math.round((geser[p * 2 + 1] / skala + 0.5) * 255);
    img.data[p * 4 + 2] = 128;
    img.data[p * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { url: c.toDataURL(), skala };
}

export default function KursorAir() {
  const lubangRef = useRef(null);
  const titikRef = useRef(null);
  const petaRef = useRef(null);
  const distorsiRef = useRef(null);

  useEffect(() => {
    // cuma buat mouse, layar sentuh ga punya kursor
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches)
      return;

    const lubang = lubangRef.current;
    const titik = titikRef.current;
    const { url, skala } = petaLubang();
    petaRef.current.setAttribute("href", url);

    const gaya = document.createElement("style");
    gaya.textContent =
      "*{cursor:none!important} input,textarea{cursor:text!important} select{cursor:pointer!important}";
    document.head.appendChild(gaya);

    const mouse = { x: 0, y: 0 };
    const posisi = { x: 0, y: 0 };
    let frame = 0;
    let tampil = false;
    let kuat = 0; // 0 = ga ada distorsi, 1 = penuh
    let laju = 0; // kecepatan perubahan kuat, ini yang bikin mantul
    let terakhirGerak = 0;
    let sebelum = 0;

    const gambar = () => {
      const geser = `translate3d(${posisi.x - RADIUS}px, ${posisi.y - RADIUS}px, 0)`;
      lubang.style.transform = titik.style.transform = geser;
      // nilai minus pas mantul = distorsinya kebalik sebentar
      distorsiRef.current.setAttribute("scale", skala * kuat);
    };

    const jalan = (waktu) => {
      const dt = Math.min(Math.max((waktu - sebelum) / 1000, 0), 1 / 30);
      sebelum = waktu;

      posisi.x += (mouse.x - posisi.x) * LEMBUT;
      posisi.y += (mouse.y - posisi.y) * LEMBUT;

      // pegas menuju 1 (lagi gerak) atau 0 (udah diam)
      const target = waktu - terakhirGerak < DIAM ? 1 : 0;
      const pegas = target ? MUNCUL : HILANG;
      laju += ((target - kuat) * pegas.kaku - laju * pegas.redam) * dt;
      kuat += laju * dt;

      const beres =
        target === 0 && Math.abs(kuat) < 0.005 && Math.abs(laju) < 0.05;
      if (beres) kuat = laju = 0;
      gambar();
      frame = beres ? 0 : requestAnimationFrame(jalan);
    };

    const gerak = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      terakhirGerak = performance.now();
      if (!tampil) {
        tampil = true;
        posisi.x = mouse.x;
        posisi.y = mouse.y;
        gambar();
        lubang.style.opacity = titik.style.opacity = 1;
      }
      if (!frame) {
        sebelum = terakhirGerak;
        frame = requestAnimationFrame(jalan);
      }
    };
    const pergi = () => {
      tampil = false;
      lubang.style.opacity = titik.style.opacity = 0;
    };

    window.addEventListener("pointermove", gerak);
    document.documentElement.addEventListener("pointerleave", pergi);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", gerak);
      document.documentElement.removeEventListener("pointerleave", pergi);
      gaya.remove();
    };
  }, []);

  return (
    <>
      <svg aria-hidden="true" className="absolute h-0 w-0">
        <filter
          id="lubang-hitam"
          x="0"
          y="0"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            ref={petaRef}
            x="0"
            y="0"
            width={D}
            height={D}
            preserveAspectRatio="none"
            result="peta"
          />
          <feDisplacementMap
            ref={distorsiRef}
            in="SourceGraphic"
            in2="peta"
            scale="0"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>
      <div
        ref={lubangRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[9998] rounded-full opacity-0"
        style={{ width: D, height: D, backdropFilter: "url(#lubang-hitam)" }}
      />
      {/* dipisah dari lensa, biar blend difference-nya kena ke halaman */}
      <div
        ref={titikRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[10000] opacity-0 mix-blend-difference"
        style={{ width: D, height: D }}
      >
        <span className="absolute left-1/2 top-1/2 size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white" />
        <span className="absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
      </div>
    </>
  );
}
