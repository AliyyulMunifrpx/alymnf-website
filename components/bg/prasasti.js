// ===== Batu prasasti di sabuk asteroid: tulisan deboss, bercahaya pas didekati =====
import * as THREE from "three";
import {
  PRASASTI,
  WARNA_SIHIR,
  BESAR_PRASASTI,
  JARAK_PRASASTI,
  TINGGI,
} from "./konstanta.js";

const W = 3.4;
const H = 4.2;
const D = 0.75;

// noise buat bentuk batu, beda seed = beda bentuk
const acak = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  const h = (t) => t * t * (3 - 2 * t);
  const u = h(x - i),
    v = h(y - j),
    w = h(z - k);
  const L = THREE.MathUtils.lerp;
  const c = (a, b, d) => acak(i + a, j + b, k + d);
  return L(
    L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v),
    L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}

// lempeng berkepala lengkung, pinggirnya sompal
function bentukBatu(benih) {
  const geo = new THREE.BoxGeometry(W, H, D, 44, 54, 10);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  const normal = geo.attributes.normal;
  const depan = new Float32Array(p.count);
  const lengkung = 0.4 + acak(benih, 1, 0) * 0.9;
  const miring = (acak(benih, 2, 0) - 0.5) * 0.25; // kepalanya ga simetris
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    if (normal.getZ(i) > 0.9) {
      depan[i] = 1;
      uv.setXY(i, x / W + 0.5, y / H + 0.5);
    }
    const tx = Math.abs(x) / (W / 2);
    const ty = y / (H / 2);
    const depanSisi = z > D / 2 - 0.001;
    if (ty > 0)
      y -=
        Math.pow(ty, 3) * (Math.pow(tx, 2.4) * lengkung - (x / W) * miring * 2);
    x *= 1 + Math.max(-ty, 0) * (acak(benih, 3, 0) - 0.3) * 0.2;
    const tepi = Math.max(tx, Math.abs(ty));
    z *= 1 - 0.28 * Math.pow(tepi, 8);
    const kasar = THREE.MathUtils.smoothstep(tepi, 0.7, 1);
    const n1 = noise(x * 1.3 + benih * 7, y * 1.3, z * 1.3) - 0.5;
    const n2 = noise(x * 4, y * 4 + benih * 3, z * 4) - 0.5;
    x += (n1 * 0.6 + n2 * 0.14) * kasar;
    y +=
      ((noise(x * 1.5, y * 1.5 + benih * 11, z) - 0.5) * 0.55 + n2 * 0.1) *
      kasar;
    z += depanSisi ? (n1 * 0.16 + n2 * 0.08) * kasar : n1 * 0.45 + n2 * 0.14;
    p.setXYZ(i, x, y, z);
  }
  geo.setAttribute("depan", new THREE.BufferAttribute(depan, 1));
  return geo;
}

// tulisan digambar putih di kanvas, warnanya diatur shader
function teksturTeks({ judul, teks }) {
  const kanvas = document.createElement("canvas");
  kanvas.width = 1024;
  kanvas.height = 1264;
  const g = kanvas.getContext("2d");
  const tekstur = new THREE.CanvasTexture(kanvas);
  tekstur.anisotropy = 8;

  const lebar = 1024 * 0.76;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 1024, 1264);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";

  // huruf dikecilin sampai paragrafnya muat
  let px = 70;
  let baris;
  do {
    g.font = `700 ${px}px Georgia, "Times New Roman", serif`;
    baris = [];
    let b = "";
    for (const kata of teks.split(" ")) {
      const coba = b ? `${b} ${kata}` : kata;
      if (b && g.measureText(coba).width > lebar) {
        baris.push(b);
        b = kata;
      } else b = coba;
    }
    baris.push(b);
    px -= 2;
  } while (baris.length * (px + 2) * 1.35 > 680 && px > 30);
  const sela = (px + 2) * 1.35;
  const mulai = 720 - ((baris.length - 1) * sela) / 2;
  baris.forEach((s, i) => g.fillText(s, 512, mulai + i * sela));
  g.font = `700 92px Georgia, "Times New Roman", serif`;
  g.fillText(judul, 512, mulai - sela - 80, lebar);
  return tekstur;
}

const VERT = `
attribute float depan;
varying vec2 vUv;
varying vec3 vLokal, vDunia;
varying float vDepan;
void main() {
  vUv = uv;
  vDepan = depan;
  vLokal = position;
  vec4 dunia = modelMatrix * vec4(position, 1.0);
  vDunia = dunia.xyz;
  gl_Position = projectionMatrix * viewMatrix * dunia;
}`;

const FRAG = `
uniform sampler2D teks;
uniform vec3 sihir;
uniform float nyala, waktu, benih;
varying vec2 vUv;
varying vec3 vLokal, vDunia;
varying float vDepan;

float acak(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(acak(i), acak(i + vec3(1,0,0)), f.x), mix(acak(i + vec3(0,1,0)), acak(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(acak(i + vec3(0,0,1)), acak(i + vec3(1,0,1)), f.x), mix(acak(i + vec3(0,1,1)), acak(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float n = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { n += a * noise(p); p *= 2.2; a *= 0.5; }
  return n;
}

void main() {
  // permukaan batu
  float besar = fbm(vLokal * 1.6 + benih);
  float halus = fbm(vLokal * 9.0);
  float serat = 1.0 - smoothstep(0.0, 0.03, abs(fbm(vLokal * 2.1 + 5.0 + benih) - 0.47));
  float tinggi = besar * 0.22 + halus * 0.06 - serat * 0.02;
  vec3 N = normalize(cross(dFdx(vDunia), dFdy(vDunia)));
  // tonjolan kecil dari turunan tinggi
  vec3 sx = dFdx(vDunia), sy = dFdy(vDunia);
  vec3 r1 = cross(sy, N), r2 = cross(N, sx);
  float det = dot(sx, r1);
  N = normalize(abs(det) * N - sign(det) * (dFdx(tinggi) * r1 + dFdy(tinggi) * r2));

  vec3 batu = vec3(0.26, 0.23, 0.22) * (0.35 + besar * 0.9 + halus * 0.45) * (1.0 - serat * 0.45);
  vec3 V = normalize(cameraPosition - vDunia);
  // lampunya ikut arah pandang, jadi muka batu ga pernah gelap total
  float utama = max(dot(N, normalize(V + vec3(-0.5, 0.6, 0.0))), 0.0);
  float tepi = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 warna = batu * (vec3(0.16, 0.17, 0.24) + vec3(0.95, 0.82, 0.7) * utama);
  warna += sihir * tepi * (0.03 + 0.05 * nyala);

  if (vDepan > 0.99) {
    // tulisan deboss: cekung, pinggir dalamnya kebayang, bibir bawahnya kena cahaya
    vec2 geser = vec2(-0.0036, 0.0032); // arah datang cahaya (kiri atas)
    float huruf = texture2D(teks, vUv).r;
    float seberang = texture2D(teks, vUv + geser).r;
    float bayang = huruf * (1.0 - seberang);
    float bibir = (1.0 - huruf) * texture2D(teks, vUv - geser).r;
    warna *= 1.0 - 0.68 * huruf;
    warna *= 1.0 - 0.7 * bayang;
    warna += (batu * 2.0 + 0.09) * bibir;

    // pas didekati: cahaya putih tipis keluar dari pahatan, dari atas ke bawah
    float garis = 1.12 - nyala * 1.35;
    float buka = smoothstep(garis - 0.05, garis + 0.09, vUv.y + (noise(vec3(vUv * 9.0, benih)) - 0.5) * 0.08);
    float lingkar = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.785;
      vec2 arah = vec2(cos(a), sin(a) * 0.81);
      lingkar += texture2D(teks, vUv + arah * 0.005).r + texture2D(teks, vUv + arah * 0.011).r * 0.6;
    }
    lingkar /= 12.8;
    float napas = 0.93 + 0.07 * sin(waktu * 1.8 + vUv.y * 6.0);
    warna = mix(warna, sihir * napas * (1.0 - 0.18 * bayang), huruf * buka);
    warna += sihir * lingkar * buka * (1.0 - huruf * 0.8) * 0.42 * napas;
  }
  gl_FragColor = vec4(warna, 1.0);
}`;

export function buatPrasasti({ scene, rel, simpan, bahan, bohlam, posisiRel }) {
  const panjang = rel.getLength();
  const sihir = new THREE.Color().setStyle(
    WARNA_SIHIR,
    THREE.LinearSRGBColorSpace,
  );
  const atasDunia = THREE.Object3D.DEFAULT_UP;
  const waktu = { value: 0 };

  const daftar = PRASASTI.map((data, i) => {
    const s = posisiRel(data.p) * panjang;
    const titik = rel.getPointAt(s / panjang);
    const samping = new THREE.Vector3()
      .crossVectors(rel.getTangentAt(s / panjang), atasDunia)
      .normalize();
    const letak = titik
      .clone()
      .addScaledVector(samping, data.sisi * JARAK_PRASASTI);
    letak.y += TINGGI + (Math.random() - 0.5) * 2;

    const nyala = { value: 0 };
    const mesh = new THREE.Mesh(
      simpan(bentukBatu(i + 1)),
      bahan({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          teks: { value: simpan(teksturTeks(data)) },
          sihir: { value: sihir },
          benih: { value: i * 3.7 + 1 },
          nyala,
          waktu,
        },
      }),
    );
    const grup = new THREE.Group();
    grup.position.copy(letak);
    // menghadap ke jalan, ke arah kamera datang
    const mata = rel.getPointAt(Math.max(s - 11, 0) / panjang);
    mata.y += TINGGI;
    grup.lookAt(mata);
    grup.rotateY((Math.random() - 0.5) * 0.24);
    grup.rotateZ((Math.random() - 0.5) * 0.2);
    grup.scale.setScalar(BESAR_PRASASTI * (0.92 + Math.random() * 0.16));
    grup.add(mesh);

    const pendar = bohlam(sihir, 9);
    pendar.position.z = -0.9; // di belakang batu, jadi kayak aura
    grup.add(pendar);
    scene.add(grup);

    // garis pandang dari jalan ke batu, asteroid lain ga boleh nutupin
    const pandang = [24, 18, 12, 7].map((j) => {
      const dari = rel.getPointAt(Math.max(s - j, 0) / panjang);
      dari.y += TINGGI;
      return new THREE.Line3(dari, letak);
    });
    return { s, grup, letak, nyala, pendar, pandang };
  });

  const dekat = new THREE.Vector3();
  const arah = new THREE.Vector3();
  const halus = THREE.MathUtils.smoothstep;
  let lalu = performance.now();

  return {
    halangi: (posisi) =>
      daftar.some(
        ({ letak, pandang }) =>
          letak.distanceTo(posisi) < 8 ||
          pandang.some(
            (g) =>
              g.closestPointToPoint(posisi, true, dekat).distanceTo(posisi) < 4,
          ),
      ),
    // jalan diperlambat (tanpa berhenti) di depan tiap batu, biar sempat kebaca
    lambat: (jarak) =>
      daftar.reduce((hasil, { s }) => {
        const x = (jarak - (s - 11)) / 9;
        return hasil - 9 * 0.65 * x * Math.exp(-x * x);
      }, jarak),
    // toleh ke batu; hasilnya dipakai buat jarak fokus
    kamera(camera, keDepan, jarak, detik) {
      const kini = performance.now();
      const dt = Math.min((kini - lalu) / 1000, 0.1);
      lalu = kini;
      waktu.value = detik;
      let fokus = null;
      daftar.forEach(({ s, grup, letak, nyala, pendar }, i) => {
        const sisa = s - jarak; // jarak batu di depan kamera
        grup.visible = sisa < 90 && sisa > -15;
        grup.position.y = letak.y + Math.sin(detik * 0.6 + i * 2.1) * 0.18;
        // nyala saat dilihat, sekitar 2 detik sampai tulisannya keluar semua
        const nyalakan = sisa < 14 && sisa > -15; // baru nyala kalau udah dekat
        nyala.value = THREE.MathUtils.clamp(
          nyala.value + (nyalakan ? dt / 2 : -dt),
          0,
          1,
        );
        pendar.material.opacity = 0.07 * nyala.value;

        const w = (1 - halus(sisa, 17, 34)) * halus(sisa, 1, 8);
        if (w <= 0) return;
        arah.subVectors(grup.position, camera.position);
        fokus = { w, jarak: arah.length() };
        keDepan.lerp(arah.normalize(), w).normalize();
        camera.up.lerp(atasDunia, w).normalize(); // tulisannya ga ikut miring
      });
      return fokus;
    },
  };
}
