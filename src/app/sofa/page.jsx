"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import Adegan from "./Adegan.jsx";
import Navbar from "./Navbar.jsx";
import { DURASI_BERDIRI, DURASI_GESER, SOFA, WARNA } from "./data.js";

const JUDUL_SAAT_DETAIL = false; // false = "alymnf" disembunyikan saat detail

export default function Sofa() {
  const [warna, setWarna] = useState(WARNA[0].kode);
  const [{ aktif, arah }, setSlide] = useState({ aktif: 0, arah: 1 });
  const terakhir = useRef(0);
  const tarik = useRef({ x: 0, y: 0 }); // gerakan drag yang belum dipakai
  const info = SOFA[aktif];
  // minta: tombol sudah diklik, terbuka: karakter sudah menepuk
  const [minta, setMinta] = useState(false);
  const [terbuka, setTerbuka] = useState(false);
  const diminta = useRef(false);
  const [lebarLayar, setLebarLayar] = useState(0);
  const [foto, setFoto] = useState([]);
  const lebarPanel = Math.min(
    Math.max(380, lebarLayar * 0.44),
    640,
    lebarLayar * 0.92,
  );
  const lega = lebarLayar >= 640; // di HP panelnya menutupi layar

  const bukaDetail = () => {
    diminta.current = true;
    setMinta(true);
  };
  const tutupDetail = () => {
    diminta.current = false;
    setMinta(false);
    setTerbuka(false);
  };

  useEffect(() => {
    const ukur = () => setLebarLayar(window.innerWidth);
    ukur();
    window.addEventListener("resize", ukur);
    return () => window.removeEventListener("resize", ukur);
  }, []);

  // 1 = berikutnya, -1 = sebelumnya (berputar terus)
  // animasi muncul: siap = model termuat, duduk = karakter sudah duduk
  const [siap, setSiap] = useState(false);
  const [duduk, setDuduk] = useState(false);
  const [selesai, setSelesai] = useState(false);
  const sudahSelesai = useRef(false);
  useEffect(() => {
    if (!duduk) return;
    const t = setTimeout(() => {
      sudahSelesai.current = true;
      setSelesai(true);
    }, 1200);
    return () => clearTimeout(t);
  }, [duduk]);
  // jeda hanya dipakai saat animasi muncul
  const jeda = (detik) => (selesai ? "0s" : `${detik}s`);
  const muncul =
    "transition-[translate,scale,opacity] duration-500 ease-out motion-reduce:transition-none";

  const geser = (ke) => {
    if (diminta.current || !sudahSelesai.current) return;
    if (
      Date.now() - terakhir.current <
      (DURASI_BERDIRI + DURASI_GESER) * 1000 + 100
    )
      return;
    terakhir.current = Date.now();
    setSlide((s) => ({
      aktif: (s.aktif + ke + SOFA.length) % SOFA.length,
      arah: ke,
    }));
  };

  useEffect(() => {
    const tekan = (e) => {
      if (e.key === "Escape") tutupDetail();
      if (e.target.tagName === "INPUT") return;
      if (e.key === "ArrowRight") geser(1);
      if (e.key === "ArrowLeft") geser(-1);
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);

  const custom = !WARNA.some((w) => w.kode === warna);
  const cincin = "ring-2 ring-primary ring-offset-2 ring-offset-second3";

  return (
    <div className="w-full h-dvh bg-second3 relative overflow-hidden">
      <div
        className={`absolute inset-x-0 top-0 h-20 z-10 pointer-events-none ${muncul}`}
        style={{
          translate: siap ? "0 0" : "0 -100%",
          opacity: siap ? 1 : 0,
          transitionDelay: jeda(0.3),
        }}
      >
        <Navbar sembunyi={terbuka} />
      </div>
      <h1
        className={`absolute top-20 font-poppins font-semibold left-1/2 -translate-x-1/2 text-primary text-[15rem] origin-top transition-all duration-700 motion-reduce:transition-none ${!siap || (terbuka && !JUDUL_SAAT_DETAIL) ? "opacity-0" : ""} ${siap ? "" : "mt-10"}`}
        // saat detail, judul pindah ke tengah ruang yang tersisa
        style={
          terbuka && lega
            ? {
                left: (lebarLayar + lebarPanel) / 2,
                scale: Math.min(1, (lebarLayar - lebarPanel) / 1200),
              }
            : undefined
        }
      >
        alymnf
      </h1>

      {/* sofa 3D di tengah, drag untuk memutar */}
      <div
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          tarik.current.x += e.movementX;
          tarik.current.y += e.movementY;
        }}
      >
        <Canvas camera={{ fov: 30 }} dpr={[1, 2]}>
          <Suspense fallback={null}>
            <Adegan
              aktif={aktif}
              arah={arah}
              warna={warna}
              tarik={tarik}
              minta={minta}
              onTepuk={() => setTerbuka(true)}
              onFoto={setFoto}
              onSiap={() => setSiap(true)}
              onDuduk={() => setDuduk(true)}
              ruang={terbuka && lega ? lebarPanel : 0}
            />
          </Suspense>
        </Canvas>
      </div>

      {/* pilihan warna */}
      <div className="absolute right-6 top-1/2 -translate-y-1/2 flex flex-col gap-4">
        {/* warna lain naik dari tombol pelangi */}
        {WARNA.map((w, i) => (
          <button
            key={w.kode}
            type="button"
            aria-label={w.nama}
            aria-pressed={warna === w.kode}
            onClick={() => setWarna(w.kode)}
            className={`size-8 rounded-full cursor-pointer ${muncul} ${warna === w.kode ? cincin : ""}`}
            style={{
              backgroundColor: w.kode,
              translate: duduk ? "0 0" : `0 ${(WARNA.length - i) * 48}px`,
              opacity: duduk ? 1 : 0,
              transitionDelay: jeda(0.35 + (WARNA.length - 1 - i) * 0.12),
            }}
          />
        ))}

        {/* pelangi = warna bebas */}
        <label
          className={`relative z-10 size-8 rounded-full cursor-pointer ${muncul} ${custom ? cincin : ""}`}
          style={{
            background:
              "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)",
            scale: duduk ? "1" : "0",
            transitionDelay: jeda(0),
          }}
        >
          <input
            type="color"
            aria-label="Pick a custom color"
            value={warna}
            onChange={(e) => setWarna(e.target.value)}
            className="absolute inset-0 size-full opacity-0 cursor-pointer"
          />
        </label>
      </div>

      <div
        className={`absolute bottom-0 left-0 w-full grid grid-cols-[1fr_auto_1fr] items-end gap-4 p-6 transition-[translate,opacity] duration-500 ${!duduk || terbuka ? "opacity-0 pointer-events-none" : ""}`}
        style={{
          translate: duduk ? "0 0" : "0 24px",
          transitionDelay: jeda(0.7),
        }}
      >
        <div className="flex gap-2 justify-self-start">
          <button
            type="button"
            onClick={bukaDetail}
            className="text-second3 bg-primary py-2 px-4 rounded-full whitespace-nowrap cursor-pointer"
          >
            see detail
          </button>
          {[
            [-1, "<", "Previous sofa"],
            [1, ">", "Next sofa"],
          ].map(([ke, ikon, label]) => (
            <button
              key={ke}
              type="button"
              aria-label={label}
              onClick={() => geser(ke)}
              className="text-second3 size-10 bg-primary rounded-full cursor-pointer"
            >
              {ikon}
            </button>
          ))}
        </div>

        <div className="flex flex-col items-center text-center font-poppins text-primary">
          <p>{info.nama}</p>
          <p>{info.deskripsi}</p>
        </div>

        <p className="justify-self-end text-primary font-semibold font-poppins">
          {info.harga}
        </p>
      </div>

      {/* panel detail, keluar dari kiri setelah karakter menepuk */}
      <aside
        aria-label={`${info.nama} details`}
        inert={!terbuka}
        className={`absolute inset-y-0 left-0 bg-white shadow-2xl p-8 flex flex-col gap-4 overflow-y-auto font-poppins text-primary transition-transform duration-500 ease-out motion-reduce:transition-none ${terbuka ? "translate-x-0" : "-translate-x-[110%]"}`}
        style={{ width: lebarPanel }}
      >
        <button
          type="button"
          aria-label="Close details"
          onClick={tutupDetail}
          className="self-end size-10 shrink-0 rounded-full bg-primary text-second3 cursor-pointer"
        >
          ✕
        </button>
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold">{info.nama}</h2>
            <p>{info.deskripsi}</p>
          </div>
          <p className="text-2xl font-semibold">{info.harga}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6">
          {info.detail?.map(([label, isi]) => (
            <div key={label} className="border-t border-primary/15 py-3">
              <dt className="text-sm opacity-60">{label}</dt>
              <dd>{isi}</dd>
            </div>
          ))}
        </dl>
        {/* foto dari berbagai sisi: 2 besar di atas, 3 di bawah */}
        <ul className="mt-auto grid grid-cols-6 gap-3">
          {foto.map((f, i) => (
            <li key={f.nama} className={i < 2 ? "col-span-3" : "col-span-2"}>
              <img
                src={f.src}
                alt={`${info.nama}, ${f.nama.toLowerCase()} view`}
                className="w-full aspect-4/3 rounded-xl bg-second3"
              />
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
