"use client";

import { usePathname } from "next/navigation";

// ganti dengan URL halaman Mindly lo
const TANPA_NAVBAR = ["/pint-1"];

export default function Sembunyikan({ children }) {
  return TANPA_NAVBAR.includes(usePathname()) ? null : children;
}
