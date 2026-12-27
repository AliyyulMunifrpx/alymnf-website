// cara pakai: node silau.mjs ./components/bg/pulau-awal.js
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.log("Pakai: node silau.mjs path/ke/pulau-awal.js");
  process.exit(1);
}

const emas = `  const emas = bahan({
    vertexShader: \`
      varying vec3 vN, vDunia;
      void main() {
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 d = modelMatrix * vec4(position, 1.0);
        vDunia = d.xyz;
        gl_Position = projectionMatrix * viewMatrix * d;
      }\`,
    fragmentShader: \`
      uniform float waktu;
      varying vec3 vN, vDunia;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vDunia);
        if (dot(N, V) < 0.0) N = -N;
        vec3 R = reflect(-V, N);
        float depan = max(dot(N, normalize(vec3(0.5, 0.6, 0.6))), 0.0);
        float kilap = pow(max(dot(R, normalize(vec3(0.3, 0.4, 0.8))), 0.0), 14.0);
        float tepi = pow(1.0 - max(dot(N, V), 0.0), 2.0);
        vec3 c = vec3(0.62, 0.36, 0.09) * (0.45 + depan);
        c += vec3(1.0, 0.85, 0.5) * kilap * 1.4;
        c += vec3(1.0, 0.55, 0.15) * tepi * 0.8;
        // kilau yang menyapu bingkai pelan-pelan
        float garis = fract((vDunia.x + vDunia.y) * 0.07 - waktu * 0.22) - 0.5;
        c += vec3(1.0, 0.92, 0.7) * exp(-garis * garis * 220.0) * 0.8;
        gl_FragColor = vec4(c, 1.0);
      }\`,
    uniforms: { waktu },
    side: THREE.DoubleSide,
  });
`;

const silau = `  // ----- silau lensa dari matahari -----
  const lensa = new THREE.Mesh(
    simpan(new THREE.PlaneGeometry(2, 2)),
    bahan({
      vertexShader: \`
        uniform vec3 matahari;
        varying vec2 vLayar, vSurya;
        varying float vRasio, vAda;
        void main() {
          vec4 k = projectionMatrix * vec4(mat3(viewMatrix) * matahari, 0.0);
          vRasio = projectionMatrix[1][1] / projectionMatrix[0][0];
          vAda = step(0.0, k.w);
          vSurya = k.xy / max(k.w, 0.001);
          vLayar = position.xy;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }\`,
      fragmentShader: \`
        uniform float surya;
        varying vec2 vLayar, vSurya;
        varying float vRasio, vAda;

        float bulatan(vec2 p, float r) {
          float d = length(p);
          return smoothstep(r, r * 0.75, d) * (0.45 + 0.55 * smoothstep(r * 0.3, r, d));
        }

        void main() {
          vec2 skala = vec2(vRasio, 1.0);
          vec2 p = (vLayar - vSurya) * skala;
          float d = length(p);
          // inti, garis melintang, dan jari-jari halus
          vec3 c = vec3(1.0, 0.62, 0.28) * exp(-d * 7.0) * 0.5;
          c += vec3(1.0, 0.45, 0.2) * exp(-abs(p.y) * 55.0) * exp(-abs(p.x) * 1.4) * 0.55;
          float sudut = atan(p.y, p.x);
          float jari = pow(abs(sin(sudut * 6.0)), 14.0) + 0.5 * pow(abs(sin(sudut * 11.0 + 1.0)), 20.0);
          c += vec3(1.0, 0.75, 0.45) * jari * exp(-d * 5.0) * 0.22;
          c += vec3(1.0, 0.3, 0.1) * exp(-pow((d - 0.55) * 22.0, 2.0)) * 0.07;
          // pantulan lensa berjajar lewat tengah layar
          vec2 q = vLayar * skala;
          vec2 s = vSurya * skala;
          c += vec3(1.0, 0.35, 0.1) * bulatan(q - s * 0.45, 0.06) * 0.13;
          c += vec3(0.5, 0.8, 0.4) * bulatan(q + s * 0.25, 0.035) * 0.14;
          c += vec3(0.3, 0.55, 1.0) * bulatan(q + s * 0.7, 0.11) * 0.08;
          c += vec3(1.0, 0.55, 0.2) * bulatan(q + s * 1.25, 0.19) * 0.07;
          // pudar kalau mataharinya keluar layar
          float kuat = surya * vAda * (1.0 - smoothstep(0.9, 1.5, length(vSurya)));
          gl_FragColor = vec4(c * kuat, 1.0);
        }\`,
      uniforms: { matahari, surya },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lensa.renderOrder = 20;
  lensa.frustumCulled = false;
  grup.add(lensa);

`;

const ubah = [
  [
    /const ARAH_MATAHARI = new THREE\.Vector3\([^)]*\)/,
    "const ARAH_MATAHARI = new THREE.Vector3(0.38, 0.11, -1)",
  ],
  [/vec3\(1\.25, 0\.46, 0\.06\), dekat\)/, "vec3(0.72, 0.24, 0.035), dekat)"],
  [/  const emas = bahan\(\{[\s\S]*?side: THREE\.DoubleSide,\n  \}\);\n/, emas],
  [
    /o\.material = emas;\n/,
    "o.material = emas;\n      o.layers.enable(1); // ikut berpendar\n",
  ],
  [
    /  \/\/ ----- kamera pembuka -----/,
    silau + "  // ----- kamera pembuka -----",
  ],
];

const asli = fs.readFileSync(file, "utf8");
let kode = asli.replace(/\r\n/g, "\n");
const gagal = ubah.filter(([pola]) => !pola.test(kode));
if (gagal.length || kode.includes("silau lensa")) {
  console.log(
    "Dibatalkan, file tidak diubah. Tidak cocok atau sudah dipasang:",
  );
  gagal.forEach(([pola]) => console.log("- " + pola.source));
  process.exit(1);
}
for (const [pola, baru] of ubah) kode = kode.replace(pola, () => baru);
fs.writeFileSync(file + ".bak", asli);
fs.writeFileSync(file, kode);
console.log("Selesai. File lama disimpan di " + file + ".bak");
