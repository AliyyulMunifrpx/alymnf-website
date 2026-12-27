// jalankan SETELAH danau.mjs: node pantai.mjs ./components/bg/pulau-awal.js
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.log("Pakai: node pantai.mjs path/ke/pulau-awal.js");
  process.exit(1);
}

// garis pantai: kira-kira 9.5 di depan bingkai, berkelok mengikuti sin(x * 0.23)
const tanah = `  const cekung = (x, d) => {
    const s = d + Math.sin(x * 0.23) * 1.6; // bibir pantai berkelok
    return -2.6 * (1 - mulus(s, 4, 11)) + 0.5 * mulus(s, 9, 12);
  };
  const tinggiTanah = (x, z) =>
    cekung(x, z - Z) +
    TANAH_AWAL +`;

const rumput = `    // rumpun jarang di kiri-kanan, mundur dari tepi air
    const k = n % 40;
    const acak = (a) => Math.abs(Math.sin(k * a) * 43758.5453) % 1;
    const cx = (k % 2 ? 1 : -1) * (7 + acak(91.7) * 24);
    const cz = 9.5 - Math.sin(cx * 0.23) * 1.6 + 3.5 + acak(47.3) * 12;
    const x = cx + (Math.random() - 0.5) * 2.6;
    const z = Z + cz + (Math.random() - 0.5) * 2;
    bantu.position.set(x, tinggiTanah(x, z) - 0.05, z);
    bantu.rotation.set(
      (Math.random() - 0.5) * 0.5,
      Math.random() * 6.3,
      (Math.random() - 0.5) * 0.5,
    );
    const tinggi = 0.7 + Math.random() ** 2 * 1.1;
    bantu.scale.set(1 + Math.random(), tinggi, tinggi);`;

const ubah = [
  [/  const cekung = \(r\) =>[\s\S]*?TANAH_AWAL \+/, () => tanah],
  [/const JUMLAH_RUMPUT = \d+;/, () => "const JUMLAH_RUMPUT = 1800;"],
  [
    /(for \(let n = 0; n < JUMLAH_RUMPUT; n\+\+\) \{\n)[\s\S]*?(\n\s*bantu\.updateMatrix\(\);)/,
    (m, a, b) => a + rumput + b,
  ],
  [
    /new THREE\.CircleGeometry\(15\.5, 96\)/,
    () => "new THREE.PlaneGeometry(700, 352)",
  ],
  [
    /danau\.position\.set\(0, TANAH_AWAL - 0\.2, Z\);/,
    () =>
      "danau.position.set(0, TANAH_AWAL - 0.2, Z - 164); // sampai cakrawala",
  ],
  [
    /\(luar - dalam\) \* 0\.6\);\n\s*\}\n/,
    (m) =>
      m +
      `          // buih tipis di bibir pantai
          float tepi = vDunia.z - \${(Z + 9.5).toFixed(1)} + sin(vDunia.x * 0.23) * 1.6 + sin(waktu * 0.8 + vDunia.x * 0.5) * 0.35;
          c += vec3(0.5, 0.26, 0.16) * exp(-tepi * tepi * 4.0);
          // yang jauh menyatu dengan cakrawala
          float jauh = smoothstep(50.0, 230.0, distance(vDunia, cameraPosition));
          c = mix(c, warnaLangit(normalize(vec3(V.x, 0.015, V.z))), jauh);
`,
  ],
];

const asli = fs.readFileSync(file, "utf8");
let kode = asli.replace(/\r\n/g, "\n");
const gagal = ubah.filter(([pola]) => !pola.test(kode));
if (gagal.length) {
  console.log(
    "Dibatalkan, file tidak diubah. Pastikan danau.mjs sudah dijalankan.",
  );
  gagal.forEach(([pola]) => console.log("- " + pola.source));
  process.exit(1);
}
for (const [pola, baru] of ubah) kode = kode.replace(pola, baru);
fs.writeFileSync(file + ".bak5", asli);
fs.writeFileSync(file, kode);
console.log("Selesai. File lama disimpan di " + file + ".bak5");
