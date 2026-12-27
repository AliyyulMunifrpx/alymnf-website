// Mau tambah sofa? Cukup tambah satu objek di SOFA.
export const SOFA = [
  {
    model: "/assets/sofa.glb",
    nama: "Arden Sofa",
    deskripsi: "Button-tufted three-seater",
    harga: "$2,450",
    lebar: 2.93, // lebar di layar
    terang: 2.2, // pengali warna, >1 karena teksturnya abu-abu
    putar: 0, // putar kalau modelnya tidak menghadap depan (radian)
    pojok: -0.78, // posisi duduk dari tengah, minus = kiri
    detail: [
      ["Size", "240 x 92 x 82 cm"],
      ["Material", "Faux leather"],
      ["Frame", "Solid ash wood"],
      ["Warranty", "5 years"],
    ],
  },
  {
    model: "/assets/sofa2.glb",
    nama: "Luna Curve",
    deskripsi: "Curved sofa for relaxed living rooms",
    harga: "$2,980",
    lebar: 2.7,
    terang: 1,
    putar: 0,
    pojok: -0.76,
    detail: [
      ["Size", "260 x 115 x 74 cm"],
      ["Material", "Soft velvet"],
      ["Frame", "Solid wood & dense foam"],
      ["Warranty", "3 years"],
    ],
  },
  {
    model: "/assets/chair.glb",
    nama: "Noa Chair",
    deskripsi: "Slim dining armchair",
    harga: "$390",
    lebar: 0.92,
    terang: 2,
    putar: -Math.PI / 6, // model aslinya serong 30 derajat
    kain: "MI_Leather01", // hanya material ini yang diganti warnanya
    detail: [
      ["Size", "60 x 58 x 84 cm"],
      ["Material", "Faux leather"],
      ["Frame", "Metal legs"],
      ["Warranty", "2 years"],
    ], // kursi: tanpa "pojok", duduk di tengah
  },
];

export const WARNA = [
  { nama: "Cream", kode: "#d8c3a5" },
  { nama: "Terracotta", kode: "#c4633f" },
  { nama: "Olive green", kode: "#6b7a4a" },
  { nama: "Navy blue", kode: "#2f4368" },
];

export const KARAKTER = "/assets/anime.glb";
export const TINGGI = 1.7; // tinggi karakter
export const KULIT = "#ffd9c2"; // warna kulit
export const DURASI_GESER = 0.9; // detik
export const DURASI_BERDIRI = 0.45; // detik, berdiri sebelum sofa bergeser
export const DURASI_MASUK = 1.8; // detik, sofa masuk saat web pertama dibuka
