"use client";

import Image from "next/image.js";
import { useState } from "react";

const MENU = ["Home", "Collection", "Studio"];

const Ikon = ({ d }) => (
  <svg
    viewBox="0 0 24 24"
    className="size-4"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

// lengkungan terbalik di kiri-kanan tab, supaya terlihat menyatu dengan tepi atas
const Sudut = ({ sisi }) => (
  <span
    aria-hidden="true"
    className={`absolute top-0 size-3 ${sisi === "kiri" ? "-left-3" : "-right-3"}`}
    style={{
      background: `radial-gradient(circle at ${sisi === "kiri" ? "bottom left" : "bottom right"}, transparent 12px, var(--color-primary) 12.5px)`,
    }}
  />
);

export default function Navbar({ sembunyi }) {
  const [aktif, setAktif] = useState(MENU[0]);
  const bulat =
    "size-9 rounded-full flex items-center justify-center cursor-pointer";

  return (
    <header
      inert={sembunyi}
      className={`absolute inset-x-0 top-0 z-10 h-20 pointer-events-none font-poppins text-primary transition-opacity duration-300 ${sembunyi ? "opacity-0" : ""}`}
    >
      <div className="absolute left-4 sm:left-10 top-5 h-9 flex items-center gap-2 pointer-events-auto">
        <Image
          alt="Logo"
          src="/assets/logo.svg"
          width={36}
          height={36}
          className="h-9 w-9"
        />
        <span className="font-semibold">alymnf</span>
      </div>
      <nav
        aria-label="Main menu"
        className="absolute left-1/2 top-0 -translate-x-1/2 hidden md:flex gap-1 rounded-b-2xl bg-primary px-2 pt-1 pb-2 pointer-events-auto"
      >
        <Sudut sisi="kiri" />
        {MENU.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={aktif === m}
            onClick={() => setAktif(m)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-wide cursor-pointer transition-colors ${aktif === m ? "bg-white text-primary" : "text-second3/60 hover:text-second3"}`}
          >
            {m}
          </button>
        ))}
        <Sudut sisi="kanan" />
      </nav>

      <div className="absolute right-4 sm:right-10 top-5 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          aria-label="Account"
          className={`${bulat} bg-white`}
        >
          <Ikon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5" />
        </button>
        <button type="button" aria-label="Cart" className={`${bulat} bg-white`}>
          <Ikon d="M6 8h12l1 12H5L6 8ZM9 8V7a3 3 0 0 1 6 0v1" />
        </button>
        <button
          type="button"
          className="hidden sm:block px-2 text-sm font-medium cursor-pointer"
        >
          Contact
        </button>
        <button
          type="button"
          aria-label="Open menu"
          className={`${bulat} bg-primary text-second3`}
        >
          <Ikon d="M6 9h12M9 15h9" />
        </button>
      </div>
    </header>
  );
}
