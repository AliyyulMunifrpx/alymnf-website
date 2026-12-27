import * as THREE from "three";

// ===== ATUR DI SINI =====
const JUMLAH = 46; // banyaknya helai asap
const TINGGI_ASAP = 3.8; // panjang helai
const LEBAR_ASAP = 0.3; // lebar di bagian tengah
const TEBAL = 0.34; // kepekatan, 0..1
const LAJU = 0.16; // kecepatan naik
const WARNA = new THREE.Color(0.78, 0.66, 1.0); // putih keunguan

const VERT = `
attribute vec3 akar;
attribute vec3 acak;
uniform float waktu;
varying vec2 vUv;
varying float vHidup, vBenih;
void main() {
  float umur = fract(waktu * ${LAJU.toFixed(3)} * (0.6 + acak.x * 0.8) + acak.y);
  float h = position.y; // 0 = pangkal, 1 = ujung
  float tinggi = ${TINGGI_ASAP.toFixed(2)} * (0.55 + acak.z * 0.7) * smoothstep(0.0, 0.7, umur);
  vec3 p = akar;
  p.y += h * tinggi + umur * umur * 0.9; // lama-lama lepas dari tanah
  // meliuk pelan, makin ke atas makin goyang
  float fase = acak.y * 30.0 + h * 4.5 - waktu * 0.9;
  p.x += sin(fase) * 0.32 * h + sin(fase * 2.3) * 0.08 * h;
  p.z += cos(fase * 0.8) * 0.2 * h;
  // runcing di dua ujung seperti bilah pedang
  float bentuk = pow(max(sin(3.14159 * pow(h, 0.75)), 0.0), 1.3);
  vec3 kanan = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  p += kanan * position.x * ${LEBAR_ASAP.toFixed(2)} * (0.5 + acak.x) * bentuk;
  vUv = vec2(position.x + 0.5, h);
  vHidup = smoothstep(0.0, 0.2, umur) * (1.0 - smoothstep(0.55, 1.0, umur));
  vBenih = acak.z * 20.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const FRAG = `
uniform float waktu;
uniform vec3 warna;
varying vec2 vUv;
varying float vHidup, vBenih;
float acak(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(acak(i), acak(i + vec2(1, 0)), f.x), mix(acak(i + vec2(0, 1)), acak(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float x = abs(vUv.x - 0.5) * 2.0;
  // serat memanjang yang mengalir ke atas
  float serat = noise(vec2(vUv.x * 5.0 + vBenih, vUv.y * 3.0 - waktu * 0.8));
  float lembut = pow(1.0 - x, 1.6);
  float a = lembut * (0.35 + serat * 1.1) * vHidup * ${TEBAL.toFixed(2)};
  a *= smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
  gl_FragColor = vec4(warna, a);
}`;

export function buatAsap({ scene, bahan, simpan }) {
  const waktu = { value: 0 };

  // cari titik di sela batu: permukaan atas yang agak cekung
  const cariSela = (model) => {
    let mesh;
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (o.isMesh) mesh ||= o;
    });
    const pos = mesh.geometry.attributes.position;
    mesh.geometry.computeBoundingBox();
    const k = mesh.geometry.boundingBox;
    const jari = (k.max.x - k.min.x) / 2;
    const hasil = [];
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i);
      const atas = v.y / k.max.y;
      if (atas < 0.44 || atas > 0.84) continue;
      if (Math.hypot(v.x, v.z) > jari * 0.92) continue;
      hasil.push(v.applyMatrix4(mesh.matrixWorld));
    }
    return hasil;
  };

  return {
    waktu,
    // pusat = posisi frame, biar mukamu ga ketutupan asap
    pasang(model, pusat) {
      const sela = cariSela(model).filter(
        (p) => !(Math.abs(p.x - pusat.x) < 3.5 && p.z > pusat.z - 0.5),
      );
      if (!sela.length) return;
      const dasar = new THREE.PlaneGeometry(1, 1, 2, 40);
      dasar.translate(0, 0.5, 0);
      const geo = simpan(new THREE.InstancedBufferGeometry());
      geo.index = dasar.index;
      geo.setAttribute("position", dasar.attributes.position);
      geo.instanceCount = JUMLAH;
      const akar = new Float32Array(JUMLAH * 3);
      const acak = new Float32Array(JUMLAH * 3);
      for (let i = 0; i < JUMLAH; i++) {
        sela[Math.floor(Math.random() * sela.length)].toArray(akar, i * 3);
        acak.set([Math.random(), Math.random(), Math.random()], i * 3);
      }
      geo.setAttribute("akar", new THREE.InstancedBufferAttribute(akar, 3));
      geo.setAttribute("acak", new THREE.InstancedBufferAttribute(acak, 3));
      const asap = new THREE.Mesh(
        geo,
        bahan({
          vertexShader: VERT,
          fragmentShader: FRAG,
          uniforms: { waktu, warna: { value: WARNA } },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      asap.frustumCulled = false;
      scene.add(asap);
    },
  };
}
