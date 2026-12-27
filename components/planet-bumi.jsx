import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const PECAHAN = 7; // makin besar, pecahannya makin kecil & banyak
const TERANG = 1.8; // terang permukaan bumi

const VERT = `
attribute vec3 pusat; // titik tengah bongkahan
uniform float pecah, putar, radius;
uniform vec3 lawan;
varying vec2 vUv;
varying vec3 vArah, vAsli, vView, vN;
varying float vPanas;
float acak1(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5453); }
void main() {
  float c = cos(putar), s = sin(putar);
  mat3 R = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vec3 asal = R * position;
  vec3 tengah = R * pusat;
  vec3 nc = normalize(tengah);
  float k = max(pecah * 1.6 - (1.0 - dot(nc, lawan)) * 0.35, 0.0);
  vec3 pos = asal + (tengah - asal) * min(k * 2.0, 0.3);
  pos += (nc * (0.3 + acak1(normalize(pusat))) - lawan * 0.25) * k * radius * 1.3;
  vUv = uv;
  vAsli = normalize(position);
  vArah = R * vAsli;
  vN = normalize(normalMatrix * (R * normal));
  vPanas = k;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
const float CAHAYA_ATAS = 0.4;
const float CAHAYA_DEPAN = 0.6; // makin besar, makin banyak sisi depan yang terang
uniform sampler2D peta, lampu;
uniform float muncul, pecah, terang;
uniform vec3 lawan;
varying vec2 vUv;
varying vec3 vArah, vAsli, vView, vN;
varying float vPanas;
float acak(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(acak(i), acak(i + vec3(1,0,0)), f.x), mix(acak(i + vec3(0,1,0)), acak(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(acak(i + vec3(0,0,1)), acak(i + vec3(1,0,1)), f.x), mix(acak(i + vec3(0,1,1)), acak(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
// tekstur dibaca linear, balikin ke sRGB
vec3 srgb(vec3 c) { return pow(c, vec3(1.0 / 2.2)); }
void main() {
  vec3 q = vAsli;
  vec3 N = normalize(vN), V = normalize(vView);

  // cahaya datang dari arah planet lawan, agak dari atas & depan
  vec3 arahLawan = normalize((viewMatrix * vec4(lawan, 0.0)).xyz);
  vec3 L = normalize(arahLawan + vec3(0.0, CAHAYA_ATAS, CAHAYA_DEPAN));
  float cahaya = max(dot(N, L), 0.0);
  vec3 warna = srgb(texture2D(peta, vUv).rgb) * (0.06 + cahaya * terang);
  // lampu kota di sisi gelap
  warna += srgb(texture2D(lampu, vUv).rgb) * (1.0 - smoothstep(0.0, 0.35, cahaya)) * 1.5;

  // puing: batu hitam kayak meteor, permukaannya kasar
  vec3 kasar = vec3(noise(q * 28.0), noise(q * 28.0 + 17.0), noise(q * 28.0 + 41.0)) - 0.5;
  vec3 M = normalize((gl_FrontFacing ? N : -N) + kasar * 1.4);
  float serat = noise(q * 9.0) * 0.6 + noise(q * 40.0) * 0.4;
  vec3 batu = vec3(0.035, 0.032, 0.032) * (0.3 + serat * 1.4);
  batu += vec3(0.11, 0.10, 0.095) * max(dot(M, L), 0.0) * serat;
  batu += vec3(0.35, 0.32, 0.3) * pow(max(dot(M, normalize(L + V)), 0.0), 18.0); // kilap tipis
  warna = mix(warna, batu, smoothstep(0.0, 0.12, vPanas));
  gl_FragColor = vec4(mix(vec3(0.02, 0.002, 0.008), warna, muncul), 1.0);
}`;

// ukuran & pusat diseragamkan, lalu segitiga dikelompokkan jadi bongkahan
function siapkan(mesh, tengah, skala, radius) {
  const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  g.translate(-tengah.x, -tengah.y, -tengah.z).scale(skala, skala, skala);
  const hasil = g.toNonIndexed();
  g.dispose();

  const p = hasil.attributes.position.array;
  const pusat = new Float32Array(p.length);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.length; i += 9) {
    v.set(
      p[i] + p[i + 3] + p[i + 6],
      p[i + 1] + p[i + 4] + p[i + 7],
      p[i + 2] + p[i + 5] + p[i + 8],
    ).normalize();
    // digoyang dikit biar garis pecahnya ga kotak-kotak
    const { x, y, z } = v;
    v.x += Math.sin(y * 13 + z * 7) * 0.08;
    v.y += Math.sin(z * 11 + x * 9) * 0.08;
    v.z += Math.sin(x * 12 + y * 8) * 0.08;
    v.multiplyScalar(PECAHAN).round().normalize().multiplyScalar(radius);
    for (let k = 0; k < 9; k += 3) v.toArray(pusat, i + k);
  }
  hasil.setAttribute("pusat", new THREE.BufferAttribute(pusat, 3));
  return hasil;
}

// daftar = [{ lawan: Vector3 }], hasilnya { mesh, aura, u }
export function buatPlanetBumi({ scene, radius, model, simpan, daftar }) {
  let batal = false;
  simpan({ dispose: () => (batal = true) });
  const peta = { value: null };
  const lampu = { value: null };

  const planet = daftar.map(({ lawan }) => {
    const u = {
      peta,
      lampu,
      lawan: { value: lawan },
      radius: { value: radius },
      terang: { value: TERANG },
      muncul: { value: 0 },
      panas: { value: 0 },
      pecah: { value: 0 },
      putar: { value: 0 },
    };
    const bahan = simpan(
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: u,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Group(); // diisi begitu model selesai dimuat
    scene.add(mesh);
    // aura dimatikan, objek kosong ini cuma biar kode animasi di BgRel tetap jalan
    const aura = {
      position: new THREE.Vector3(),
      visible: false,
      material: { uniforms: { kuat: { value: 0 } } },
    };
    return { mesh, aura, u, bahan };
  });

  new GLTFLoader().load(
    model,
    (gltf) => {
      if (batal) return;
      gltf.scene.updateMatrixWorld(true);
      const kotak = new THREE.Box3().setFromObject(gltf.scene);
      const tengah = kotak.getCenter(new THREE.Vector3());
      const skala = (radius * 2) / kotak.getSize(new THREE.Vector3()).x;

      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        peta.value = simpan(o.material.map);
        lampu.value = simpan(o.material.emissiveMap);
        const g = simpan(siapkan(o, tengah, skala, radius));
        for (const { mesh, bahan } of planet) {
          const bagian = new THREE.Mesh(g, bahan);
          bagian.frustumCulled = false;
          mesh.add(bagian);
        }
      });
    },
    undefined,
    (err) => console.error("Gagal memuat model bumi:", err),
  );

  return planet;
}
