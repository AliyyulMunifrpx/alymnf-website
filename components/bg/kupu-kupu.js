import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { TANAH, PULAU_Z, PULAU_LEBAR, PULAU_PANJANG } from "./konstanta.js";

// ===== ATUR DI SINI =====
const MODEL = "/kupu-kupu.glb"; // taruh di folder public
const JUMLAH = 3;
const UKURAN = 1.3; // lebar rentang sayap
const LAJU = 1; // kecepatan terbang keliling
const RENDAH = 1.8; // tinggi terbang dari tanah
const TINGGI = 6;
const AREA_X = Math.min(PULAU_LEBAR * 0.6, 11); // jangkauan kiri-kanan
const AREA_Z = PULAU_PANJANG * 0.7; // jangkauan depan-belakang
const KUNING = new THREE.Color(1.0, 0.78, 0.15).multiplyScalar(0.6); // 1 = terang penuh
const BUTIR = 160; // butiran per kupu-kupu
const PER_DETIK = 50; // seberapa rapat jejaknya
const UMUR = 2.8; // detik sebelum butiran hilang

const SAYAP_VERT = `
#include <common>
#include <skinning_pars_vertex>
varying vec2 vUv;
void main() {
  vUv = uv;
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
}`;

// corak sayap tetap kelihatan, tapi menyala kuning
const SAYAP_FRAG = `
uniform sampler2D peta;
uniform vec3 warna;
varying vec2 vUv;
void main() {
  vec4 t = texture2D(peta, vUv);
  if (t.a < 0.3) discard;
  float terang = dot(t.rgb, vec3(0.3, 0.6, 0.1));
  vec3 c = warna * (0.35 + terang * 1.3) + vec3(1.0, 0.95, 0.7) * pow(terang, 3.0) * 0.6;
  gl_FragColor = vec4(c, 1.0);
}`;

const BUTIR_VERT = `
attribute float lahir, acak;
uniform float waktu, dpr;
varying float vAlpha;
void main() {
  float umur = waktu - lahir;
  float sisa = clamp(1.0 - umur / ${UMUR.toFixed(1)}, 0.0, 1.0);
  vec3 p = position;
  p.y -= umur * umur * (0.04 + acak * 0.08); // jatuh pelan
  p.x += sin(umur * 3.0 + acak * 20.0) * 0.12 * umur;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min((2.0 + acak * 5.0) * dpr * sisa * (18.0 / -mv.z), 16.0 * dpr);
  float kelip = 0.65 + 0.35 * sin(waktu * 9.0 + acak * 40.0);
  vAlpha = sisa * kelip;
}`;

const BUTIR_FRAG = `
uniform vec3 warna;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = exp(-d * d * 4.0) * (1.0 - smoothstep(0.8, 1.0, d));
  vec3 c = mix(warna, vec3(1.0, 0.97, 0.8), exp(-d * d * 12.0));
  gl_FragColor = vec4(c, a * vAlpha);
}`;

export function buatKupuKupu({ scene, bahan, simpan, dpr, selesai }) {
  // ----- butiran cahaya -----
  const total = JUMLAH * BUTIR;
  const geo = simpan(new THREE.BufferGeometry());
  const posisi = new THREE.BufferAttribute(new Float32Array(total * 3), 3);
  const lahir = new THREE.BufferAttribute(new Float32Array(total).fill(-99), 1);
  const acak = new Float32Array(total).map(() => Math.random());
  geo.setAttribute("position", posisi);
  geo.setAttribute("lahir", lahir);
  geo.setAttribute("acak", new THREE.BufferAttribute(acak, 1));
  const waktu = { value: 0 };
  const butiran = new THREE.Points(
    geo,
    bahan({
      vertexShader: BUTIR_VERT,
      fragmentShader: BUTIR_FRAG,
      uniforms: { waktu, dpr: { value: dpr }, warna: { value: KUNING } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  butiran.frustumCulled = false;
  scene.add(butiran);

  // ----- kupu-kupu -----
  const kupu = Array.from({ length: JUMLAH }, () => {
    const grup = new THREE.Group();
    scene.add(grup);
    // tiap ekor punya jalur acak sendiri
    const fase = Array.from({ length: 6 }, () => Math.random() * 6.3);
    const laju = Array.from({ length: 3 }, () => 0.7 + Math.random() * 0.6);
    return { grup, fase, laju, mixer: null, sisa: 0, urut: 0 };
  });

  // gabungan beberapa gelombang, jadi arahnya ga gampang ditebak
  const letak = (k, t, ke) => {
    const [a, b, c, d, e, f] = k.fase;
    const [u, v, w] = k.laju;
    const s = t * LAJU;
    const x =
      Math.sin(s * 0.23 * u + a) * 0.7 + Math.sin(s * 0.61 * v + b) * 0.3;
    const z =
      Math.sin(s * 0.13 * v + c) * 0.75 + Math.sin(s * 0.41 * w + d) * 0.25;
    const y =
      Math.sin(s * 0.37 * w + e) * 0.7 + Math.sin(s * 1.3 * u + f) * 0.3;
    return ke.set(
      x * AREA_X,
      TANAH + (RENDAH + TINGGI) / 2 + (y * (TINGGI - RENDAH)) / 2,
      PULAU_Z + z * AREA_Z,
    );
  };

  new GLTFLoader().load(MODEL, ({ scene: model, animations }) => {
    if (selesai()) return;

    // modelnya bawa kubus yang ga dipakai, dibuang
    const buang = [];
    const bahanBaru = new Map();
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.isSkinnedMesh) return buang.push(o);
      const asli = o.material;
      if (!bahanBaru.has(asli)) {
        asli.map.colorSpace = THREE.NoColorSpace;
        simpan(asli.map);
        simpan(asli);
        bahanBaru.set(
          asli,
          bahan({
            vertexShader: SAYAP_VERT,
            fragmentShader: SAYAP_FRAG,
            uniforms: { peta: { value: asli.map }, warna: { value: KUNING } },
            side: THREE.DoubleSide,
          }),
        );
      }
      o.material = bahanBaru.get(asli);
      o.frustumCulled = false;
      simpan(o.geometry);
    });
    buang.forEach((o) => o.removeFromParent());

    // awal animasi isinya diam, jadi cuma diambil bagian mengepak
    const kepak = THREE.AnimationUtils.subclip(
      animations[0],
      "kepak",
      90,
      219,
      30,
    );

    kupu.forEach((k, i) => {
      const badan = clone(model); // wajib clone ini buat model bertulang
      const skala = UKURAN / 7.83; // 7.83 = rentang sayap asli
      badan.scale.setScalar(skala);
      badan.position.set(-0.49 * skala, 0.2 * skala, 0);
      const hadap = new THREE.Group();
      hadap.rotation.y = Math.PI / 2; // kepala aslinya menghadap -X
      hadap.add(badan);
      k.grup.add(hadap);

      k.mixer = new THREE.AnimationMixer(badan);
      const aksi = k.mixer.clipAction(kepak);
      aksi.timeScale = 0.9 + Math.random() * 0.25;
      aksi.play();
      k.mixer.update(i * 0.7); // kepakannya ga barengan
    });
  });

  const tuju = new THREE.Vector3();
  let sebelum = 0;

  return {
    // dipakai lapisan sinema buat cahaya atmosfer di sekitar tiap ekor
    posisi: kupu.map((k) => k.grup.position),
    warna: KUNING,
    // dipanggil tiap frame
    perbarui(detik) {
      const dt = Math.min(Math.max(detik - sebelum, 0), 1 / 20);
      sebelum = detik;
      waktu.value = detik;

      let adaBaru = false;
      kupu.forEach((k, i) => {
        letak(k, detik, k.grup.position);
        letak(k, detik + 0.3, tuju);
        k.grup.lookAt(tuju);
        k.grup.visible = !!k.mixer;
        if (!k.mixer) return;
        k.mixer.update(dt);

        k.sisa += dt * PER_DETIK;
        while (k.sisa >= 1) {
          k.sisa--;
          const n = i * BUTIR + (k.urut++ % BUTIR);
          const p = k.grup.position;
          const sebar = () => (Math.random() - 0.5) * UKURAN * 0.45;
          posisi.setXYZ(n, p.x + sebar(), p.y + sebar(), p.z + sebar());
          lahir.setX(n, detik);
          adaBaru = true;
        }
      });
      if (adaBaru) posisi.needsUpdate = lahir.needsUpdate = true;
    },
  };
}
