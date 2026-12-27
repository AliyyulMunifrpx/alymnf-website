import * as THREE from "three";
import { TINGGI } from "./konstanta.js";

// ===== ATUR DI SINI =====
const DEPAN = 16; // jarak pecahan di depan kamera saat jadi sorotan
const SAMPING = 5.5; // geser ke kiri/kanan dari tali
const LEBAR = 5.2; // setengah lebar pecahan
const TINGGI_PECAHAN = 3.8; // setengah tinggi pecahan
const REM = 9; // seberapa lama kamera melambat, 0 = ga melambat
// [bab, posisi di rentang sabuk (0..1), sisi, warna]
const LAYANAN = [
  ["web", 0.25, 1, new THREE.Color(0.25, 0.75, 1.0)],
  ["app", 0.7, -1, new THREE.Color(1.0, 0.45, 0.2)],
];

const VERT = `
attribute vec3 pusat; // titik tengah tiap segitiga
uniform float pecah;
varying vec2 vP;
varying vec3 vBary;
attribute vec3 bary;
float acak(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5453); }
void main() {
  vP = position.xy;
  vBary = bary;
  float r = acak(pusat.xy);
  float a = pecah * (3.0 + r * 9.0);
  vec2 q = position.xy - pusat.xy;
  q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * (1.0 - pecah * 0.4);
  vec3 p = vec3(pusat.xy + q, 0.0);
  p.xy += normalize(pusat.xy + 0.001) * pecah * (0.3 + r) * 4.0;
  p.z -= pecah * pecah * (8.0 + r * 30.0); // tersedot ke depan
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAG = `
uniform float waktu, muncul, susun, pecah, jenis;
uniform vec3 warna;
varying vec2 vP;
varying vec3 vBary;
float acak(float n) { return fract(sin(n * 91.7) * 43758.5453); }
// kotak bersudut tumpul: 1 = di dalam
float kotak(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + r;
  return 1.0 - smoothstep(0.0, 0.015, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r);
}
float garis(vec2 p, vec2 c, vec2 b, float r) {
  return kotak(p, c, b, r) - kotak(p, c, b - 0.018, r);
}
// tiap blok meluncur masuk bergantian
float blok(vec2 p, vec2 c, vec2 b, float urut) {
  float t = smoothstep(urut * 0.09, urut * 0.09 + 0.3, susun);
  return kotak(p, c - vec2(0.0, (1.0 - t) * 0.25), b, 0.025) * t;
}

// jendela browser yang menyusun halaman
float web(vec2 p) {
  float c = garis(p, vec2(0.0), vec2(0.72, 0.55), 0.05);
  c += kotak(p, vec2(0.0, 0.42), vec2(0.72, 0.006), 0.0);
  for (int i = 0; i < 3; i++)
    c += 1.0 - smoothstep(0.018, 0.026, length(p - vec2(-0.64 + float(i) * 0.07, 0.485)));
  c += blok(p, vec2(-0.3, 0.24), vec2(0.32, 0.05), 0.0);
  c += blok(p, vec2(-0.38, 0.11), vec2(0.24, 0.022), 1.0) * 0.6;
  c += blok(p, vec2(-0.5, -0.02), vec2(0.12, 0.04), 2.0);
  c += blok(p, vec2(0.38, 0.12), vec2(0.24, 0.2), 3.0) * 0.45;
  for (int i = 0; i < 3; i++)
    c += blok(p, vec2(-0.44 + float(i) * 0.44, -0.3), vec2(0.19, 0.15), 4.0 + float(i)) * 0.3;
  return c;
}

// ponsel dengan kartu, grafik, dan tombol
float app(vec2 p) {
  float c = garis(p, vec2(0.0), vec2(0.36, 0.72), 0.1);
  c += kotak(p, vec2(0.0, 0.655), vec2(0.09, 0.022), 0.02);
  c += blok(p, vec2(0.0, 0.43), vec2(0.28, 0.13), 0.0) * 0.5;
  for (int i = 0; i < 6; i++) {
    float tinggi = 0.04 + 0.09 * (0.5 + 0.5 * sin(waktu * 1.6 + float(i) * 1.3));
    c += blok(p, vec2(-0.23 + float(i) * 0.092, -0.02 + tinggi), vec2(0.028, tinggi), 1.0 + float(i) * 0.5);
  }
  for (int i = 0; i < 2; i++)
    c += blok(p, vec2(0.0, -0.17 - float(i) * 0.16), vec2(0.28, 0.06), 4.0 + float(i)) * 0.4;
  for (int i = 0; i < 4; i++)
    c += blok(p, vec2(-0.21 + float(i) * 0.14, -0.6), vec2(0.035, 0.035), 6.0);
  return c;
}

void main() {
  vec2 p = vP / vec2(${LEBAR.toFixed(1)}, ${TINGGI_PECAHAN.toFixed(1)});
  vec2 isi = p * vec2(${(LEBAR / TINGGI_PECAHAN).toFixed(3)}, 1.0);
  float gambar = jenis < 0.5 ? web(isi * 0.82) : app(isi * 0.82);
  // kaca gelap, kilau berjalan, dan retakan di tepi tiap serpihan
  float kilau = exp(-pow(fract((p.x + p.y) * 0.35 - waktu * 0.12) - 0.5, 2.0) * 220.0);
  float tepi = 1.0 - smoothstep(0.0, 0.02, min(vBary.x, min(vBary.y, vBary.z)));
  float luar = 1.0 - smoothstep(0.0, 0.035, vBary.x); // sisi terluar pecahan
  vec3 c = vec3(0.012, 0.018, 0.035) + warna * 0.05 * (1.0 - length(p) * 0.5);
  c += mix(warna, vec3(1.0), 0.35) * clamp(gambar, 0.0, 1.0);
  c += warna * (kilau * 0.18 + tepi * (0.08 + pecah * 0.9));
  c += mix(warna, vec3(1.0), 0.6) * luar * 0.7;
  float a = (0.82 + clamp(gambar, 0.0, 1.0) * 0.18) * muncul * (1.0 - smoothstep(0.6, 1.0, pecah));
  gl_FragColor = vec4(c, a);
}`;

// langit retak di belakang pecahan
const RETAK_VERT = `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const RETAK_FRAG = `
uniform float tumbuh, pudar;
uniform vec3 warna;
varying vec2 vP;
float acak(float n) { return fract(sin(n * 91.7) * 43758.5453); }
float noise(float x) { float i = floor(x), f = fract(x); return mix(acak(i), acak(i + 1.0), f); }
void main() {
  float r = length(vP);
  float a = atan(vP.y, vP.x) / 6.28318 + 0.5;
  // retakan menjari, bengkok-bengkok
  float s = a * 17.0 + (noise(r * 14.0) - 0.5) * 0.55 + (noise(r * 41.0) - 0.5) * 0.2;
  float id = floor(s);
  float jauh = abs(fract(s) - 0.5) * r * 6.28318 / 17.0;
  float urat = exp(-jauh * 420.0) * step(r, tumbuh * (0.45 + acak(id) * 0.55));
  // retakan melingkar penghubung
  float k = r * 7.0 + noise(a * 60.0) * 0.6 + acak(id) * 0.5;
  float cincin = exp(-abs(fract(k) - 0.5) * 90.0 / 7.0 * 3.0) * step(0.45, acak(floor(k) + id * 7.0)) * step(r, tumbuh * 0.6);
  float terang = (urat + cincin * 0.6) * (1.0 - smoothstep(0.45, 1.0, r)) * pudar * smoothstep(0.1, 0.3, r);
  gl_FragColor = vec4(mix(warna, vec3(1.0), 0.5) * terang, 1.0);
}`;

// pecahan kaca: kipas dari tengah, beberapa lapis, titiknya diacak
function geoPecahan() {
  const SISI = 9;
  const LAPIS = 4;
  const titik = [];
  for (let l = 0; l <= LAPIS; l++) {
    titik.push(
      Array.from({ length: SISI }, (_, i) => {
        const a = ((i + (Math.random() - 0.5) * 0.6) / SISI) * Math.PI * 2;
        const r =
          (l / LAPIS) *
          (l === LAPIS
            ? 0.92 + Math.random() * 0.4
            : 0.85 + Math.random() * 0.3);
        return [
          Math.cos(a) * r * LEBAR * 1.15,
          Math.sin(a) * r * TINGGI_PECAHAN * 1.15,
        ];
      }),
    );
  }
  const pos = [];
  const pusat = [];
  const bary = [];
  const segitiga = (a, b, c, luar) => {
    const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
    [a, b, c].forEach((p, i) => {
      pos.push(p[0], p[1], 0);
      pusat.push(m[0], m[1], 0);
      // bary.x = 0 di sisi b-c, dipakai buat garis tepi luar
      bary.push(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0);
    });
    if (!luar)
      for (let i = bary.length - 9; i < bary.length; i += 3) bary[i] += 0.04;
  };
  for (let l = 0; l < LAPIS; l++) {
    for (let i = 0; i < SISI; i++) {
      const j = (i + 1) % SISI;
      segitiga(titik[l][i], titik[l + 1][i], titik[l + 1][j], l === LAPIS - 1);
      if (l > 0) segitiga(titik[l + 1][j], titik[l][j], titik[l][i], false);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("pusat", new THREE.Float32BufferAttribute(pusat, 3));
  geo.setAttribute("bary", new THREE.Float32BufferAttribute(bary, 3));
  return geo;
}

export function buatRetakan({
  scene,
  rel,
  simpan,
  bahan,
  posisiRel,
  mulai,
  selesai,
}) {
  const panjang = rel.getLength();
  const s0 = posisiRel(mulai) * panjang;
  const s1 = posisiRel(selesai) * panjang;
  const di = (s) => rel.getPointAt(THREE.MathUtils.clamp(s / panjang, 0, 1));
  const waktu = { value: 0 };
  const halus = THREE.MathUtils.smoothstep;

  const daftar = LAYANAN.map(([bab, letak, sisi, warna], i) => {
    const s = THREE.MathUtils.lerp(s0, s1, letak);
    const mata = di(s);
    mata.y += TINGGI;
    const titik = di(s + DEPAN);
    titik.y += TINGGI;
    const samping = new THREE.Vector3()
      .subVectors(titik, mata)
      .cross(THREE.Object3D.DEFAULT_UP)
      .normalize();
    titik.addScaledVector(samping, sisi * SAMPING);

    const u = {
      waktu,
      muncul: { value: 0 },
      susun: { value: 0 },
      pecah: { value: 0 },
      jenis: { value: i },
      warna: { value: warna },
    };
    const kaca = new THREE.Mesh(
      simpan(geoPecahan()),
      bahan({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: u,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const uR = {
      tumbuh: { value: 0 },
      pudar: { value: 0 },
      warna: { value: warna },
    };
    const retak = new THREE.Mesh(
      simpan(new THREE.PlaneGeometry(2, 2)),
      bahan({
        vertexShader: RETAK_VERT,
        fragmentShader: RETAK_FRAG,
        uniforms: uR,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    retak.scale.setScalar(16);
    retak.position.z = -1.5;
    retak.renderOrder = 1;
    kaca.renderOrder = 2;
    const grup = new THREE.Group();
    grup.position.copy(titik);
    grup.lookAt(mata);
    grup.add(retak, kaca);
    retak.frustumCulled = kaca.frustumCulled = false;
    grup.visible = false;
    scene.add(grup);
    return { bab, s, grup, kaca, u, uR, y: titik.y };
  });

  return {
    // memperlambat (tanpa berhenti) di depan tiap pecahan
    lambat(s) {
      return daftar.reduce((hasil, d) => {
        const x = (s - d.s) / REM;
        return hasil - REM * 0.55 * x * Math.exp(-x * x);
      }, s);
    },
    // dipanggil tiap frame, s = jarak kamera di rel
    perbarui(s, detik) {
      waktu.value = detik;
      daftar.forEach((d, i) => {
        const sisa = d.s - s; // positif = belum sampai
        d.grup.visible = sisa < 26 && sisa > -11;
        if (!d.grup.visible) return;
        d.u.muncul.value = 1 - halus(sisa, 12, 20);
        d.u.susun.value = 1 - halus(sisa, -1, 15);
        d.u.pecah.value = 1 - halus(sisa, -10, -3);
        d.uR.tumbuh.value = 1 - halus(sisa, 6, 26);
        d.uR.pudar.value = halus(sisa, -10, -2);
        d.kaca.position.y = Math.sin(detik * 0.8 + i * 3) * 0.2;
      });
    },
    // nama bab buat teks di layar
    bab(s) {
      return s < (daftar[0].s + daftar[1].s) / 2 ? "web" : "app";
    },
    // jarak di rel yang dituju tombol menu "Service"
    titikMenu: daftar[0].s - 3,
  };
}
