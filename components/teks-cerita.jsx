"use client";

import { useEffect, useState } from "react";
import Button3 from "./button-3.jsx";

// ganti isinya pakai portfolio lo. kuncinya = nama bab dari scene 3D
// label = teks kecil di atas, judul = baris 1, sub = baris 2 (buat pendek biar muat)
const ISI = {
  awal: {
    no: 1,
    label: "Home",
    judul: "Aliyyul Munif",
    sub: "Fullstack Developer",
  },
  pulau: {
    no: 2,
    label: "Selected Work",
    judul: "Selected Work",
    sub: "Scroll to explore",
  },
  foto1: {
    no: 2,
    label: "Selected Work",
    judul: "Potomanager",
    sub: "A photographer's sidekick.",
    tag: ["Web App", "System"],
    link: "#",
  },
  foto2: {
    no: 2,
    label: "Selected Work",
    judul: "Alymnf",
    sub: "My world, in motion.",
    tag: ["Portfolio", "Three.js"],
    link: "#",
  },
  foto3: {
    no: 2,
    label: "Selected Work",
    judul: "Potohaze",
    sub: "Made to be booked.",
    tag: ["Photography", "Premium Design"],
    link: "#",
  },
  foto4: {
    no: 2,
    label: "Selected Work",
    judul: "Property Web",
    sub: "Built to sell.",
    tag: ["Property", "Sales"],
    link: "#",
  },
  kecil: { no: 3, label: "About Me", judul: "I build web", sub: "end to end." },
  service: { no: 4, label: "Service", judul: "What I", sub: "can build." },
  kaget: {
    no: 5,
    label: "Warning",
    judul: "Wait, what??",
    sub: "What is this?",
  },
  incursion: {
    no: 5,
    label: "Warning",
    judul: "Is this...",
    sub: "an incursion?",
  },
  tabrakan: {
    no: 5,
    label: "Contact",
    judul: "Let's build",
    sub: "the next world.",
  },
};
// babnya: bagian mana yang bikin menu ini aktif
// ke: tujuan scroll waktu diklik (0 = atas, 1 = paling bawah)
const MENU = [
  { nama: "Home", bab: ["awal"], ke: 0 },
  {
    nama: "Selected Work",
    bab: ["pulau", "foto1", "foto2", "foto3", "foto4"],
    ke: "selected-work",
  },
  { nama: "About Me", bab: ["kecil"], ke: "about" },
  { nama: "Service", bab: ["service"], ke: "service" },
  { nama: "Contact", bab: ["kaget", "incursion", "tabrakan"], ke: 1 },
];

function pergi(ke) {
  if (typeof ke === "string") {
    document.getElementById(ke)?.scrollIntoView({ behavior: "smooth" });
    return;
  }
  const el = document.getElementById("cerita");
  if (!el) return;
  const atas = el.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({
    top: atas + (el.offsetHeight - window.innerHeight) * ke,
    behavior: "smooth",
  });
}

export default function TeksCerita() {
  const [bab, setBab] = useState("awal");
  const EMAIL = "aliyyulmunif780@gmail.com"; // di atas, dekat MENU
  const [tersalin, setTersalin] = useState(false); // di dalam TeksCerita
  // teks yang lagi tampil ketinggalan sedikit, biar sempat blur keluar dulu
  const [tampil, setTampil] = useState("awal");

  useEffect(() => {
    const ganti = (e) => setBab(e.detail);
    window.addEventListener("bab", ganti);
    return () => window.removeEventListener("bab", ganti);
  }, []);

  useEffect(() => {
    const jeda = setTimeout(() => setTampil(bab), 300);
    return () => clearTimeout(jeda);
  }, [bab]);

  const isi = ISI[tampil] ?? ISI.awal;
  const keluar = bab !== tampil;

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] text-white">
      {" "}
      <p className="absolute top-8 left-8 flex items-center gap-3 text-sm text-second3 font-light opacity-70">
        <span>{isi.no}</span>
        <span aria-hidden="true" className="h-px w-32 bg-current" />
        <span>
          {isi.label}
          {isi.tag && ` · ${isi.tag.join(" / ")}`}
        </span>
      </p>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-8">
        <div
          className="font-poppins text-left"
          style={{
            filter: keluar ? "blur(16px)" : "blur(0px)",
            transition: "filter 0.3s ease",
          }}
        >
          <h1 className="text-6xl text-second3">
            {isi.judul} <br />
            {isi.sub}
          </h1>
        </div>

        <div className="pointer-events-auto flex gap-4">
          <Button3 text={"Let's Connect"} className="text-base" />
          <Button3 text={"View My Work"} className="text-base" />
        </div>
      </div>
      {bab === "tabrakan" && (
        <div className="pointer-events-auto absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-4">
          <Button3
            text={tersalin ? "Email copied!" : EMAIL}
            className="px-8 py-3 text-base"
            onClick={() => {
              navigator.clipboard.writeText(EMAIL);
              setTersalin(true);
              setTimeout(() => setTersalin(false), 2000);
            }}
          />
          <div className="flex gap-6 text-sm opacity-70">
            <a
              href="https://wa.me/62xxxxxxxxxx"
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp
            </a>
            <a
              href="https://linkedin.com/in/username"
              target="_blank"
              rel="noreferrer"
            >
              LinkedIn
            </a>
            <a
              href="https://github.com/username"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
          </div>
        </div>
      )}
      <nav className="pointer-events-auto absolute right-6 top-1/2 flex -translate-y-1/2 flex-col items-end">
        {MENU.map((m, i) => {
          const aktif = m.bab.includes(bab);
          return (
            <div key={m.nama} className="flex flex-col items-end">
              <button
                type="button"
                onClick={() => pergi(m.ke)}
                aria-current={aktif ? "true" : undefined}
                className={`group flex cursor-pointer items-center gap-3 transition-opacity duration-300 hover:opacity-100 ${aktif ? "opacity-100" : "opacity-70"}`}
              >
                <span className="transition-transform duration-300 group-hover:-translate-x-1">
                  {m.nama}
                </span>
                <span
                  className={`h-px bg-white transition-all duration-300 group-hover:w-10 ${aktif ? "w-10" : "w-6"}`}
                />
              </button>
              {/* garis kecil di antara menu, kayak penggaris */}
              {i < MENU.length - 1 && (
                <div
                  aria-hidden="true"
                  className="flex flex-col items-end gap-[6px] py-[3px] opacity-30"
                >
                  {[0, 1, 2, 3].map((n) => (
                    <span key={n} className="h-px w-3 bg-white" />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}
