"use client";

import { useEffect, useRef } from "react";

const SMOOTH = 0.08; // 0..1, makin kecil makin halus/lambat

export default function Parallax({ children, className = "" }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let x = 0,
      y = 0,
      targetX = 0,
      targetY = 0;

    const tick = () => {
      x += (targetX - x) * SMOOTH;
      y += (targetY - y) * SMOOTH;
      el.style.setProperty("--px", x.toFixed(4));
      el.style.setProperty("--py", y.toFixed(4));
      // berhenti kalau sudah sampai tujuan
      const moving = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.001;
      raf = moving ? requestAnimationFrame(tick) : 0;
    };

    const move = (e) => {
      targetX = (e.clientX / window.innerWidth) * 2 - 1; // -1..1
      targetY = (e.clientY / window.innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {/* --depth = jarak geser maksimal (px). lapisan bergerak berlawanan arah kursor */}
      <style>{`.parallax {
        transform: translate3d(
          calc(var(--px, 0) * var(--depth, 0) * -1px),
          calc(var(--py, 0) * var(--depth, 0) * -1px),
          0
        );
      }`}</style>
      {children}
    </div>
  );
}
