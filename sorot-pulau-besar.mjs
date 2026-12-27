// cara pakai: node sorot-pulau-besar.mjs ./components/incursion-bg.jsx
import fs from "node:fs";
import path from "node:path";

const file = process.argv[2];
if (!file) {
  console.log("Pakai: node sorot-pulau-besar.mjs path/ke/file-komponen.jsx");
  process.exit(1);
}
const bg = path.join(path.dirname(file), "bg");

const modulSorot = `import * as THREE from "three";

const SINAR = 0.11; // tebal berkas cahaya di atas foto, 0 = mati

const VERT = \`
varying float vTinggi;
varying vec3 vN, vView;
void main() {
  vTinggi = uv.y;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}\`;

const FRAG = \`
uniform float kuat;
varying float vTinggi;
varying vec3 vN, vView;
void main() {
  float lembut = pow(abs(dot(normalize(vN), normalize(vView))), 2.5);
  float pudar = smoothstep(0.0, 0.4, vTinggi) * (1.0 - smoothstep(0.65, 1.0, vTinggi));
  gl_FragColor = vec4(1.0, 0.88, 0.72, lembut * pudar * kuat);
}\`;

export function buatSorotFoto({ scene, daftarFoto, bahan, simpan }) {
  const bentuk = simpan(new THREE.CylinderGeometry(0.4, 3.4, 9, 48, 1, true));
  const mat = bahan({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { kuat: { value: SINAR } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const { mesh } of daftarFoto) {
    const berkas = new THREE.Mesh(bentuk, mat);
    berkas.position.copy(mesh.position).y += 1.5;
    scene.add(berkas);
  }
}
`;

const putih = "vec3(0.92, 0.92, 0.95)";
// [pola, pengganti]
const rencana = {
  [file]: [
    [
      /from "\.\/bg\/pulau-kecil\.js";/,
      (m) => m + '\nimport { buatSorotFoto } from "./bg/sorot-foto.js";',
    ],
    [
      /const kecil = buatPulauKecil\(\{/,
      (m) => "buatSorotFoto({ scene, daftarFoto, bahan, simpan });\n  " + m,
    ],
    [
      /langit\.position\.copy\(camera\.position\);/,
      (m) =>
        m +
        "\n    langit.visible = p > MUNCUL - 0.02; // hitam sampai planet muncul",
    ],
    [/bahanTanah\("#322c3a"\)/, () => 'bahanTanah("#3a342e")'],
  ],
  [path.join(bg, "konstanta.js")]: [
    [/const TERANG_MALAM = [\d.]+;/, () => "const TERANG_MALAM = 0;"],
    [/const TERANG_LENTERA = [\d.]+;/, () => "const TERANG_LENTERA = 1.15;"],
    [/const SINAR_TALI = [\d.]+;/, () => "const SINAR_TALI = 0.45;"],
  ],
  [path.join(bg, "shader.js")]: [
    [/vec3 cahaya = vec3\(0\.04\);/, () => "vec3 cahaya = vec3(0.012);"],
    [
      /vec3 cahaya = vec3\(0\.2, 0\.18, 0\.28\) \+ vec3\(0\.35, 0\.3, 0\.45\) \* bulan;/,
      () => "vec3 cahaya = vec3(0.05) + vec3(0.14, 0.15, 0.18) * bulan;",
    ],
    // bintang jadi putih netral
    [
      /vec3\(0\.82, 0\.66, 1\.0\), vec3\(1\.0, 0\.62, 0\.62\)/,
      () => `${putih}, ${putih}`,
    ],
    [
      /vec3\(0\.8, 0\.62, 1\.0\), vec3\(1\.0, 0\.55, 0\.55\)/,
      () => `${putih}, ${putih}`,
    ],
  ],
};

const hasil = [];
const gagal = [];
for (const [nama, ubah] of Object.entries(rencana)) {
  const asli = fs.readFileSync(nama, "utf8");
  let kode = asli.replace(/\r\n/g, "\n");
  if (kode.includes("sorot-foto.js"))
    gagal.push(nama + ": sudah pernah dipasang");
  for (const [pola, baru] of ubah) {
    if (!pola.test(kode)) gagal.push(nama + ": " + pola.source);
    else kode = kode.replace(pola, baru);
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
fs.writeFileSync(path.join(bg, "sorot-foto.js"), modulSorot);
for (const [nama, asli, kode] of hasil) {
  fs.writeFileSync(nama + ".bak5", asli);
  fs.writeFileSync(nama, kode);
}
console.log("Selesai.");
