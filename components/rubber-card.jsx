"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { subscribeJelly } from "./jelly-store.jsx";

/* =========================================================
   SETTINGS
   ========================================================= */
const STRIPS = 32; // jumlah potongan. Makin banyak = lebih halus tapi lebih berat
const GAP = 2; // px, celah antar potongan (garis grid). 0 = nyaris menyatu
/* ========================================================= */

export default function RubberCard({ item }) {
  const rootRef = useRef(null);
  const bodyRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const body = bodyRef.current;
    const layer = layerRef.current;
    if (!root || !body || !layer) return;

    let strips = []; // { el, k } k = bobot parabola (1 di tengah, 0 di tepi)
    let built = false;
    let d = 0;

    const layout = () => {
      const w = body.offsetWidth;
      if (!w) return;
      const sw = w / STRIPS;
      strips.forEach((st, i) => {
        const x0 = i * sw;
        // GAP = 0 dikasih overlap 1px biar nggak ada garis antialias liar
        const x1 = (i + 1) * sw - GAP + (GAP === 0 ? 1 : 0);
        st.el.style.clipPath = `inset(0px ${Math.max(w - x1, 0)}px 0px ${x0}px)`;
        const u = ((x0 + x1) / 2 / w - 0.5) * 2;
        st.k = 1 - u * u;
      });
    };

    const paint = () => {
      for (const st of strips) {
        st.el.style.transform = `translate3d(0, ${d * st.k}px, 0)`;
      }
    };

    const build = () => {
      if (built) return;
      built = true;
      for (let i = 0; i < STRIPS; i++) {
        const el = document.createElement("div");
        el.style.cssText = "position:absolute;inset:0;will-change:transform;";
        const clone = body.cloneNode(true);
        clone.style.cssText +=
          "position:absolute;inset:0;width:100%;height:100%;aspect-ratio:auto;";
        clone.querySelectorAll("img").forEach((img) => {
          img.loading = "eager";
        });
        el.appendChild(clone);
        layer.appendChild(el);
        strips.push({ el, k: 0 });
      }
      layout();
      paint();
      layer.style.display = "block";
      body.style.opacity = "0"; // card asli tetap ada buat aksesibilitas, tapi tak terlihat
    };

    const destroy = () => {
      layer.style.display = "";
      body.style.opacity = "";
      layer.replaceChildren();
      strips = [];
      built = false;
    };

    // salinan strip cuma ada untuk card yang dekat layar
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) build();
        else destroy();
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(root);

    const ro = new ResizeObserver(layout);
    ro.observe(body);

    const unsub = subscribeJelly((next) => {
      d = next;
      if (built) paint();
    });

    return () => {
      unsub();
      io.disconnect();
      ro.disconnect();
      destroy();
    };
  }, []);

  return (
    <div ref={rootRef} className="group relative w-full">
      {/* Card asli: jadi sumber salinan, dan tampil apa adanya kalau JS belum jalan */}
      <div
        ref={bodyRef}
        className={[
          "relative flex w-full flex-col",
          "overflow-hidden rounded-xl border border-second3/20",
          "bg-primary/20",
          "aspect-auto sm:aspect-square",
        ].join(" ")}
      >
        {/* Background tetap memenuhi seluruh card */}
        <div className="absolute inset-0 z-0 overflow-hidden">
          <Image
            src={item.src2}
            alt=""
            fill
            sizes="(max-width: 639px) 100vw, 50vw"
            className="object-cover "
          />
        </div>

        {/* Desktop (md+): foto overlay */}
        <div className="relative z-10 hidden h-56 w-full shrink-0 overflow-hidden md:block sm:absolute sm:inset-0 sm:h-auto">
          <Image
            src={item.src}
            alt={item.name}
            fill
            sizes="(max-width: 639px) 100vw, 50vw"
            className={[
              "object-cover -translate-y-8",
              "sm:scale-110 sm:translate-x-8",
              "sm:transition-transform sm:duration-500 sm:ease-out",
              "sm:group-hover:translate-x-0  ",
            ].join(" ")}
          />
        </div>

        {/* Teks */}
        <div
          className={[
            "relative z-10 flex flex-col justify-start p-4 font-poppins",
            "sm:absolute sm:inset-0 sm:justify-between sm:pointer-events-none",
          ].join(" ")}
        >
          <div
            className={[
              "flex flex-col gap-3 rounded-xl ",
              " p-4 ",
              "sm:pointer-events-auto",
            ].join(" ")}
          >
            <h3 className="w-fit text-2xl font-bold text-second3 sm:text-3xl">
              {item.name}
            </h3>

            <p className="text-justify text-sm font-light text-second3/80 sm:text-base sm:text-second3/70">
              {item.description}
            </p>
          </div>
        </div>

        {/* Mobile (di bawah md): foto */}
        <div className="relative z-10 aspect-[2/1.2] w-full shrink-0 overflow-hidden md:hidden sm:absolute sm:inset-0 sm:h-auto">
          <Image
            src={item.src}
            alt={item.name}
            fill
            sizes="(max-width: 639px) 100vw, 50vw"
            className={[
              "object-cover object-bottom",
              "sm:scale-110 sm:translate-x-8",
              "sm:transition-transform sm:duration-500 sm:ease-out",
              "sm:group-hover:translate-x-0 sm:group-hover:translate-y-0",
            ].join(" ")}
          />
        </div>
      </div>

      {/* Layer strip: diisi salinan card lewat JS */}
      <div
        ref={layerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden"
      />
    </div>
  );
}
