// cara pakai: node pasang-pulau.mjs path/ke/file-komponen.jsx
import fs from "node:fs";
import path from "node:path";

const file = process.argv[2];
if (!file) {
  console.log("Pakai: node pasang-pulau.mjs path/ke/file-komponen.jsx");
  process.exit(1);
}
const bg = path.join(path.dirname(file), "bg");
const sumber = new URL("./pulau-kecil.js", import.meta.url);

const rencana = {
  [file]: [
    [
      'from "./bg/konstanta.js";',
      'from "./bg/konstanta.js";\nimport { buatPulauKecil } from "./bg/pulau-kecil.js";',
    ],
    [
      "const petaScroll = buatPeta(",
      `const kecil = buatPulauKecil({
    scene, rel, simpan, bahan, bahanTanah, bahanTanaman, bongkar,
    geoPulau: pulau.geometry, geoKerikil, bohlam, lampuPos, lampuWarna,
    selesai: () => selesai,
  });
  const petaScroll = buatPeta(`,
    ],
    [
      "const t = posisiRel(p);",
      "const t = kecil.lambat(posisiRel(p) * panjangRel) / panjangRel;",
    ],
    [
      "camera.lookAt(keDepan.normalize().add(camera.position));",
      "keDepan.normalize();\n    kecil.kamera(camera, keDepan, t * panjangRel, waktu.value);\n    camera.lookAt(keDepan.add(camera.position));",
    ],
  ],
  [path.join(bg, "konstanta.js")]: [
    [
      "  [0, 0, -145],\n];",
      "  [0, 0, -145],\n  [0, 0, -185],\n  [0, -10, -212],\n  [0, -18, -232],\n  [0, -18, -262],\n  [0, -18, -290],\n  [0, -12, -315],\n];",
    ],
    ["const AWAL_LANJUT = -145;", "const AWAL_LANJUT = -315;"],
    ["JUMLAH_LENTERA + 3;", "JUMLAH_LENTERA + 5;"],
  ],
  [path.join(bg, "shader.js")]: [
    [
      "(dunia.y - ${TANAH.toFixed(1)})",
      "(dunia.y - (dunia.z < -200.0 ? -21.0 : ${TANAH.toFixed(1)}))",
    ],
  ],
};

const hasil = [];
const gagal = [];
for (const [nama, ubah] of Object.entries(rencana)) {
  const asli = fs.readFileSync(nama, "utf8");
  let kode = asli.replace(/\r\n/g, "\n");
  if (kode.includes("pulau-kecil.js"))
    gagal.push(nama + ": sudah pernah dipasang");
  for (const [lama, baru] of ubah) {
    if (kode.split(lama).length !== 2) gagal.push(nama + ": " + lama.trim());
    else kode = kode.replace(lama, () => baru);
  }
  hasil.push([nama, asli, kode]);
}
if (gagal.length) {
  console.log(
    "Dibatalkan, tidak ada file yang diubah. Bagian ini tidak cocok:",
  );
  gagal.forEach((g) => console.log("- " + g));
  process.exit(1);
}
fs.copyFileSync(sumber, path.join(bg, "pulau-kecil.js"));
for (const [nama, asli, kode] of hasil) {
  fs.writeFileSync(nama + ".bak4", asli);
  fs.writeFileSync(nama, kode);
}
console.log("Selesai. Jangan lupa taruh kedua file .glb di folder public.");
