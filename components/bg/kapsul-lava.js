import * as THREE from "three";

// ===== ISI KAPSUL: ganti dengan data lo =====
// akar = titik celah platform tempat kakinya keluar, kapsulnya pas di atasnya
// depan-belakang: makin besar makin maju (kelihatan makin besar)
// tinggi = tinggi kapsul di atas platform
const KONTAK = [
  {
    label: "Instagram",
    isi: "@itsaliyyul",
    url: "https://instagram.com/itsaliyyul",
    akar: [-3.4, 2.84], // [kiri-kanan, depan-belakang]
    tinggi: 1.25,
  },
  {
    label: "WhatsApp",
    isi: "0823-2947-5745",
    url: "https://wa.me/6282329475745",
    akar: [0.95, 4.8], // [kiri-kanan, depan-belakang]
    tinggi: 0.9,
  },
  {
    label: "GitHub",
    isi: "aliyyulmunifrpx",
    url: "https://github.com/aliyyulmunifrpx",
    akar: [4.34, 1.28], // [kiri-kanan, depan-belakang]
    tinggi: 1.6,
  },
];

// ===== Setelan =====
const LEBAR = 2; // ukuran tiap kapsul
const TINGGI_KAPSUL = 0.65;
const TERANG_LAVA = 0.8; // 0.5 = lebih kalem

// potongan GLSL: noise + warna lava ungu
const LAVA = `
float acakL(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noiseL(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(acakL(i), acakL(i + vec3(1,0,0)), f.x), mix(acakL(i + vec3(0,1,0)), acakL(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(acakL(i + vec3(0,0,1)), acakL(i + vec3(1,0,1)), f.x), mix(acakL(i + vec3(0,1,1)), acakL(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
// panas: 0 = kerak gelap, 1 = pijar
vec3 lava(float panas) {
  vec3 c = mix(vec3(0.07, 0.0, 0.13), vec3(0.55, 0.06, 0.95), smoothstep(0.25, 0.65, panas));
  return mix(c, vec3(1.0, 0.72, 1.0), smoothstep(0.68, 0.95, panas)) * ${TERANG_LAVA.toFixed(2)};
}
`;

// ----- sulur: tabung yang tumbuh & berdenyut -----
const SULUR_VERT = `
uniform float waktu;
varying vec3 vDunia, vN, vView;
varying float vAlur;
${LAVA}
void main() {
  vAlur = uv.x; // 0 = di celah, 1 = di kapsul
  // gumpalan yang merambat naik
  float g = noiseL(vec3(position.x * 1.8, position.y * 1.8 - waktu * 1.3, position.z * 1.8));
  vec3 p = position + normal * (g - 0.45) * 0.09;
  vec4 dunia = modelMatrix * vec4(p, 1.0);
  vDunia = dunia.xyz;
  vec4 mv = viewMatrix * dunia;
  vN = normalize(normalMatrix * normal);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const SULUR_FRAG = `
uniform float waktu, tumbuh;
varying vec3 vDunia, vN, vView;
varying float vAlur;
${LAVA}
void main() {
  if (vAlur > tumbuh) discard;
  float n = noiseL(vec3(vDunia.x * 2.2, vDunia.y * 1.3 + waktu * 0.9, vDunia.z * 2.2));
  float n2 = noiseL(vDunia * 5.0 - vec3(0.0, waktu * 1.6, 0.0));
  float urat = 1.0 - smoothstep(0.0, 0.16, abs(n - 0.5));
  float tepi = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 2.0);
  float ujung = smoothstep(tumbuh - 0.07, tumbuh, vAlur) * step(tumbuh, 0.999);
  float panas = 0.44 + urat * 0.55 + n2 * 0.18 + tepi * 0.3 + ujung;
  gl_FragColor = vec4(lava(panas), 1.0);
}`;

// ----- bingkai kapsul: cincin lava + tetesan di bawah -----
const BINGKAI_VERT = `
varying vec2 vPos;
uniform vec2 ukuran;
void main() {
  vPos = (uv - 0.5) * ukuran;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const BINGKAI_FRAG = `
uniform float waktu, muncul;
varying vec2 vPos;
${LAVA}
float halusMin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
void main() {
  float r = ${(TINGGI_KAPSUL / 2).toFixed(3)};
  vec2 q = vPos;
  q.x = max(abs(q.x) - ${((LEBAR - TINGGI_KAPSUL) / 2).toFixed(3)}, 0.0);
  float kapsul = length(q) - r;
  float d = abs(kapsul) - 0.035;
  // gumpalan di tengah bawah, nyambung ke sulur
  vec2 b = vPos - vec2(0.0, -r - 0.03);
  float gumpal = length(b * vec2(0.55, 1.5)) - 0.13;
  d = halusMin(d, gumpal, 0.2);
  // pinggirnya meleleh
  d += (noiseL(vec3(vPos * 5.5, waktu * 0.7)) - 0.5) * 0.08;
  float isi = 1.0 - smoothstep(-0.02, 0.03, d);
  float pendar = exp(-max(d, 0.0) * 12.0) * 0.45;
  float n = noiseL(vec3(vPos.x * 2.4 - waktu * 0.6, vPos.y * 2.4 + waktu * 0.9, waktu * 0.2));
  vec3 warna = lava(mix(0.45, 0.25 + n * 0.85, isi));
  gl_FragColor = vec4(warna, max(isi, pendar) * muncul);
}`;

const ISI_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ISI_FRAG = `
uniform sampler2D peta;
uniform float muncul;
varying vec2 vUv;
void main() {
  vec4 t = texture2D(peta, vUv);
  gl_FragColor = vec4(t.rgb, t.a * muncul);
}`;

// teks kapsul digambar di canvas
function gambarIsi({ label, isi }) {
  const W = 600;
  const H = Math.round((W * TINGGI_KAPSUL) / LEBAR);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  const gambar = () => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = "rgba(14, 3, 26, 0.88)";
    g.beginPath();
    g.roundRect(0, 0, W, H, H / 2);
    g.fill();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#c98bff";
    g.font = "500 46px Poppins, system-ui, sans-serif";
    g.fillText(label, W / 2, H * 0.31);
    g.fillStyle = "#ffffff";
    g.font = "500 66px Poppins, system-ui, sans-serif";
    g.fillText(isi, W / 2, H * 0.68, W - 100);
  };
  gambar();
  return { c, gambar };
}

export function buatKapsulLava({
  scene,
  simpan,
  bahan,
  x,
  z,
  alas,
  lebarPlatform,
}) {
  const waktu = { value: 0 };
  const tumbuh = { value: 0 };
  const muncul = { value: 0 };
  const atas = new THREE.Scene(); // digambar setelah blur, biar teksnya tajam
  // ----- 3 kapsul kecil -----
  const opsi = { transparent: true, depthTest: false, depthWrite: false };
  const ukuran = new THREE.Vector2(LEBAR + 0.6, TINGGI_KAPSUL + 0.6);
  const bidangIsi = simpan(new THREE.PlaneGeometry(LEBAR, TINGGI_KAPSUL));
  const bidangBingkai = simpan(new THREE.PlaneGeometry(ukuran.x, ukuran.y));
  const bahanBingkai = bahan({
    vertexShader: BINGKAI_VERT,
    fragmentShader: BINGKAI_FRAG,
    uniforms: { waktu, muncul, ukuran: { value: ukuran } },
    ...opsi,
  });
  const daftar = KONTAK.map((data) => {
    const { c, gambar } = gambarIsi(data);
    const tekstur = simpan(new THREE.CanvasTexture(c));
    // gambar ulang setelah font web selesai dimuat
    document.fonts?.ready.then(() => {
      gambar();
      tekstur.needsUpdate = true;
    });
    const isi = new THREE.Mesh(
      bidangIsi,
      bahan({
        vertexShader: ISI_VERT,
        fragmentShader: ISI_FRAG,
        uniforms: { peta: { value: tekstur }, muncul },
        ...opsi,
      }),
    );
    const bingkai = new THREE.Mesh(bidangBingkai, bahanBingkai);
    isi.renderOrder = 1;
    bingkai.renderOrder = 2;
    const kapsul = new THREE.Group();
    kapsul.position.set(x + data.akar[0], alas + data.tinggi, z + data.akar[1]);
    kapsul.add(isi, bingkai);
    atas.add(kapsul);
    return { kapsul, isi, data };
  });

  // ----- sulur dari celah platform -----
  const bahanSulur = bahan({
    vertexShader: SULUR_VERT,
    fragmentShader: SULUR_FRAG,
    uniforms: { waktu, tumbuh },
  });
  const v = (dx, y, dz) => new THREE.Vector3(x + dx, y, z + dz);
  // tabung yang pangkalnya gemuk, tengahnya kurus
  const sulur = (titik, tebal) => {
    const kurva = new THREE.CatmullRomCurve3(titik, false, "centripetal");
    const RUAS = 90;
    const SISI = 14;
    const geo = simpan(new THREE.TubeGeometry(kurva, RUAS, 1, SISI, false));
    const p = geo.attributes.position;
    const pusat = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (let i = 0; i <= RUAS; i++) {
      const u = i / RUAS;
      kurva.getPointAt(u, pusat);
      const r = tebal * (0.55 + 1.1 * (1 - u) ** 3 + 0.5 * u ** 4);
      for (let j = 0; j <= SISI; j++) {
        const n = i * (SISI + 1) + j;
        s.fromBufferAttribute(p, n).sub(pusat).multiplyScalar(r).add(pusat);
        p.setXYZ(n, s.x, s.y, s.z);
      }
    }
    const mesh = new THREE.Mesh(geo, bahanSulur);
    // ga ikut lapisan pendar, biar bentuk sulurnya tetap tegas
    mesh.frustumCulled = false;
    scene.add(mesh);
  };
  // satu kaki per kapsul, lurus dari celah ke tengah bawahnya
  for (const { akar, tinggi } of KONTAK) {
    const [ax, az] = akar;
    const bawah = alas + tinggi - TINGGI_KAPSUL / 2;
    sulur(
      [
        v(ax, alas - 0.15, az),
        v(ax + 0.07, (alas + bawah) / 2, az + 0.04),
        v(ax, bawah + 0.03, az - 0.02),
      ],
      0.05,
    );
  }

  // ----- klik kontak di kapsul -----
  let kamera = null;
  const sinar = new THREE.Raycaster();
  const titik = new THREE.Vector2();
  const klik = (e) => {
    if (!kamera || muncul.value < 0.6) return;
    if (e.target.closest?.("a, button, input, textarea")) return;
    titik.set(
      (e.clientX / window.innerWidth) * 2 - 1,
      1 - (e.clientY / window.innerHeight) * 2,
    );
    sinar.setFromCamera(titik, kamera);
    const kena = daftar.find(
      ({ isi }) => sinar.intersectObject(isi).length > 0,
    );
    if (kena) window.open(kena.data.url, "_blank", "noopener");
  };
  window.addEventListener("click", klik);

  // celah platform diisi lava (peta celahnya: public/celah-lava.png)
  const celah = simpan(new THREE.TextureLoader().load("/celah-lava.png"));
  const pasangLava = (model) =>
    model.traverse((o) => {
      if (!o.isMesh) return;
      const mat = o.material;
      Object.assign(mat.uniforms, {
        celah: { value: celah },
        waktu,
        pusatLava: { value: new THREE.Vector3(x, alas, z) },
      });
      mat.fragmentShader = mat.fragmentShader
        .replace(
          "void main() {",
          `uniform sampler2D celah;
uniform float waktu;
uniform vec3 pusatLava;
${LAVA}
void main() {`,
        )
        .replace(
          /\}\s*$/,
          `  vec2 uvL = vec2(vDunia.x - pusatLava.x, pusatLava.z - vDunia.z) / ${lebarPlatform.toFixed(1)} + 0.5;
  // cuma permukaan atas
  float atasL = smoothstep(pusatLava.y - 0.55, pusatLava.y - 0.3, vDunia.y);
  vec2 m = texture2D(celah, uvL).rg * atasL;
  vec3 pl = vec3(vDunia.x, waktu * 0.35, vDunia.z);
  float alir = noiseL(pl * 0.9) * 0.6 + noiseL(pl * 2.6 + waktu * 0.3) * 0.4;
  gl_FragColor.rgb += vec3(0.4, 0.05, 0.75) * m.g * (0.1 + alir * 0.2);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, lava(0.1 + alir * 0.9), smoothstep(0.12, 0.6, m.r));
}`,
        );
      mat.needsUpdate = true;
    });

  const halus = THREE.MathUtils.smoothstep;
  return {
    atas,
    pasangLava,
    // d = jarak kamera dari frame (minus = belum sampai)
    perbarui(camera, d, detik) {
      kamera = camera;
      waktu.value = detik;
      const pergi = 1 - halus(d, -2, 5);
      tumbuh.value = halus(d, -36, -20); // sulur keluar dari celah
      muncul.value = halus(d, -23, -16) * pergi; // kapsul terangkat
      daftar.forEach(({ kapsul, data }, i) => {
        kapsul.visible = muncul.value > 0;
        kapsul.scale.setScalar(0.6 + 0.4 * muncul.value);
        // naik dari celah, lalu ngapung pelan
        kapsul.position.y =
          alas +
          data.tinggi * (0.3 + 0.7 * muncul.value) +
          Math.sin(detik * 1.4 + i * 2) * 0.04;
        kapsul.rotation.y = Math.atan2(
          camera.position.x - kapsul.position.x,
          camera.position.z - kapsul.position.z,
        );
      });
    },
    bersihkan: () => window.removeEventListener("click", klik),
  };
}
