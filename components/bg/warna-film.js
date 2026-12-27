import * as THREE from "three";

// ===== setelan pulau besar =====
const KUAT_BLOOM = 0.9;
const AMBANG_BLOOM = 0.5; // makin kecil, makin banyak yang berpendar
const KUAT_KABUT = 0.26; // cahaya volumetrik di sekitar lentera
const KUAT_KUPU = 0.34; // cahaya atmosfer kupu-kupu
const KUAT_SOROT = 0.11; // berkas lampu sorot ke foto

const VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

// lapisan akhir sinema: gambar ditampung dulu, diberi bloom + kabut + warna
// bloom diambil dari gambar akhir: posisi & halangannya pasti cocok dengan layar
export function buatWarnaFilm({
  renderer,
  simpan,
  bahan,
  waktu,
  camera,
  kedalaman,
  lampu,
  warnaLampu,
  kupu, // posisi kupu-kupu (Vector3, ikut bergerak)
  warnaKupu,
  kecil, // data pulau kecil (sorot, bobot)
}) {
  const target = simpan(
    new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }),
  );
  const uniforms = {
    gambar: { value: target.texture },
    ukuran: { value: new THREE.Vector2(1, 1) },
    bar: { value: 0 }, // 1 = bar sinema penuh
    waktu,
    pulau: { value: 0 }, // 1 = efek pulau besar aktif
    pendarDekat: { value: null },
    pendarJauh: { value: null },
    kedalaman: { value: kedalaman },
    proyeksiBalik: { value: camera.projectionMatrixInverse },
    duniaKamera: { value: camera.matrixWorld },
    lampu: { value: lampu },
    warnaLampu: { value: warnaLampu },
    kupu: { value: kupu },
    warnaKupu: { value: warnaKupu },
    diKecil: kecil.bobot,
    sorot: { value: kecil.sorot },
  };
  const layar = new THREE.Mesh(
    simpan(new THREE.PlaneGeometry(2, 2)),
    bahan({
      vertexShader: VERT,
      fragmentShader: `
        uniform sampler2D gambar, pendarDekat, pendarJauh, kedalaman;
        uniform float waktu, bar, pulau;
        uniform vec2 ukuran;
        uniform mat4 proyeksiBalik, duniaKamera;
        uniform vec3 lampu[${lampu.length}];
        uniform vec3 warnaLampu, warnaKupu;
        uniform vec3 kupu[${kupu.length}];
        varying vec2 vUv;

        uniform float diKecil;
        uniform vec3 sorot;

        float acak(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float awan(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(acak(i), acak(i + vec2(1, 0)), f.x),
                     mix(acak(i + vec2(0, 1)), acak(i + vec2(1, 1)), f.x), f.y);
        }

        // cahaya kupu-kupu yang terhambur di udara: inti lembut + pendar lebar
        float atmosfer(vec2 uv) {
          float z = texture2D(kedalaman, uv).r;
          vec4 v = proyeksiBalik * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0);
          vec3 kamera = duniaKamera[3].xyz;
          vec3 ke = (duniaKamera * vec4(v.xyz / v.w, 1.0)).xyz - kamera;
          float jauh = length(ke);
          vec3 a = ke / jauh;
          float total = 0.0;
          for (int i = 0; i < ${kupu.length}; i++) {
            vec3 q = kupu[i] - kamera;
            float b = dot(q, a);
            float d2 = max(dot(q, q) - b * b, 0.0);
            float h = sqrt(d2 + 0.12);
            // hanya bagian udara di depan benda yang ikut bercahaya
            float isi = (atan((jauh - b) / h) - atan(-b / h)) / h;
            // kabut tipis yang bergerak, biar tidak bulat rata
            vec3 p = kamera + a * clamp(b, 0.0, jauh) - kupu[i];
            float asap = 0.55 + 0.9 * awan(p.xy * 1.3 + p.z + vec2(waktu * 0.35, -waktu * 0.2));
            total += isi * (exp(-h * 2.2) * 0.8 + exp(-h * 0.55) * 0.5 * asap) * exp(-max(b, 0.0) * 0.02);
          }
          return total;
        }

        // hamburan cahaya titik di sepanjang sinar mata, berhenti di benda terdekat
        float kabut(vec2 uv) {
          float z = texture2D(kedalaman, uv).r;
          vec4 v = proyeksiBalik * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0);
          vec3 kamera = duniaKamera[3].xyz;
          vec3 ke = (duniaKamera * vec4(v.xyz / v.w, 1.0)).xyz - kamera;
          float jauh = length(ke);
          vec3 a = ke / jauh;
          jauh = min(jauh, 90.0);
          float total = 0.0;
          for (int i = 0; i < ${lampu.length}; i++) {
            vec3 q = lampu[i] - kamera;
            float b = dot(q, a);
            float h = sqrt(max(dot(q, q) - b * b, 0.0) + 0.35);
            float isi = (atan((jauh - b) / h) - atan(-b / h)) / h;
            total += isi * exp(-h * 0.28) * exp(-max(b, 0.0) * 0.025);
          }
          return total;
        }

        // pulau kecil: berkas sorot berdebu di atas foto
        vec3 suasanaKecil(vec2 uv) {
          float z = texture2D(kedalaman, uv).r;
          vec4 v = proyeksiBalik * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0);
          vec3 kamera = duniaKamera[3].xyz;
          vec3 ke = (duniaKamera * vec4(v.xyz / v.w, 1.0)).xyz - kamera;
          float jauh = length(ke);
          vec3 a = ke / jauh;

          // raymarch hanya di dalam silinder yang membungkus kerucut sorot
          float berkas = 0.0;
          vec2 o = kamera.xz - sorot.xz;
          float A = max(dot(a.xz, a.xz), 0.0001), B = dot(o, a.xz);
          float D = B * B - A * (dot(o, o) - 25.0);
          if (D > 0.0) {
            float t0 = max((-B - sqrt(D)) / A, 0.0), t1 = min((-B + sqrt(D)) / A, jauh);
            if (t1 > t0) {
              float ds = (t1 - t0) / 24.0;
              float t = t0 + ds * acak(uv * ukuran);
              for (int i = 0; i < 24; i++) {
                vec3 p = kamera + a * t;
                float naik = (p.y - sorot.y) / 12.0;
                if (naik > 0.0 && naik < 1.0) {
                  float r = length(p.xz - sorot.xz) / mix(4.6, 0.5, naik);
                  float debu = 0.55 + 0.9 * awan(p.xy * 1.1 + vec2(p.z, -waktu * 0.3));
                  berkas += (1.0 - smoothstep(0.35, 1.0, r)) * debu * (0.25 + naik) * ds;
                }
                t += ds;
              }
            }
          }
          return 1.0 - exp(-vec3(1.0, 0.9, 0.82) * berkas * ${KUAT_SOROT.toFixed(2)});
        }

        void main() {
          vec2 d = vUv - 0.5;
          // aberasi kromatik tipis di pinggir
          vec2 ab = d * dot(d, d) * 0.012;
          vec3 c = vec3(
            texture2D(gambar, vUv + ab).r,
            texture2D(gambar, vUv).g,
            texture2D(gambar, vUv - ab).b);

          if (diKecil > 0.0) c += suasanaKecil(vUv) * diKecil;
          if (pulau > 0.0) {
            c += warnaLampu * kabut(vUv) * ${KUAT_KABUT.toFixed(2)} * pulau;
            // 1 - exp: terang di tengah tanpa jadi bulatan putih keras
            c += (1.0 - exp(-atmosfer(vUv) * ${KUAT_KUPU.toFixed(2)} * warnaKupu)) * pulau;
          }
          float bloom = max(pulau, diKecil * 3.0); // kristal dibikin lebih memancar
          if (bloom > 0.0) {
            vec3 pendar = texture2D(pendarDekat, vUv).rgb * 0.7 + texture2D(pendarJauh, vUv).rgb * (1.0 + diKecil);
            pendar = clamp(pendar * ${KUAT_BLOOM.toFixed(2)} * bloom, 0.0, 1.0);
            c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - pendar); // screen
          }
          c = clamp(c, 0.0, 1.0);

          // kontras kurva-S
          c = mix(c, c * c * (3.0 - 2.0 * c), 0.2);
          // teal di bayangan, oranye di terang
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          // hitam pekat (angkasa) dibiarkan hitam
          c += vec3(-0.018, 0.012, 0.032) * smoothstep(0.0, 0.08, l) * (1.0 - smoothstep(0.08, 0.5, l));
          c *= mix(vec3(1.0), vec3(1.07, 1.0, 0.9), smoothstep(0.35, 0.9, l));
          c = mix(vec3(l), c, 0.93);

          // vignette + grain
          c *= 1.0 - smoothstep(0.25, 0.85, length(d)) * 0.4;
          float g = fract(sin(dot(vUv * ukuran + fract(waktu) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
          c += (g - 0.5) * 0.035;

          // bar sinema 2.39:1, hanya di layar mendatar
          float rasio = ukuran.x / ukuran.y;
          if (rasio > 1.0 && rasio < 2.39)
            c *= step(abs(d.y), mix(0.5, 0.5 * rasio / 2.39, bar) + 0.0001);

          gl_FragColor = vec4(c, 1.0);
        }`,
      uniforms,
      depthTest: false,
      depthWrite: false,
    }),
  );
  layar.frustumCulled = false;
  // ----- bloom: ambil yang terang & berwarna, lalu diburamkan -----
  const rt = () =>
    simpan(new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }));
  const [a, b, c, d] = [rt(), rt(), rt(), rt()];
  uniforms.pendarDekat.value = a.texture;
  uniforms.pendarJauh.value = c.texture;

  const uKabur = {
    gambar: { value: null },
    arah: { value: new THREE.Vector2() },
    saring: { value: 0 },
    jenuhMin: { value: 0.3 },
  };
  const kabur = new THREE.Mesh(
    layar.geometry,
    bahan({
      vertexShader: VERT,
      fragmentShader: `
        uniform sampler2D gambar;
        uniform vec2 arah;
        uniform float saring, jenuhMin;
        varying vec2 vUv;
        vec3 ambil(vec2 uv) {
          vec3 c = texture2D(gambar, uv).rgb;
          if (saring < 0.5) return c;
          float atas = max(c.r, max(c.g, c.b));
          float bawah = min(c.r, min(c.g, c.b));
          float jenuh = (atas - bawah) / max(atas, 0.001);
          // foto yang putih/netral tidak ikut silau
          return c * smoothstep(${AMBANG_BLOOM.toFixed(2)}, 0.95, atas) * smoothstep(jenuhMin, jenuhMin + 0.3, jenuh);
        }
        void main() {
          vec3 s = ambil(vUv) * 0.227;
          s += (ambil(vUv + arah * 1.385) + ambil(vUv - arah * 1.385)) * 0.316;
          s += (ambil(vUv + arah * 3.231) + ambil(vUv - arah * 3.231)) * 0.07;
          gl_FragColor = vec4(s, 1.0);
        }`,
      uniforms: uKabur,
      depthTest: false,
      depthWrite: false,
    }),
  );
  kabur.frustumCulled = false;
  const sapu = (dari, ke, x, y, saring = 0) => {
    uKabur.gambar.value = dari;
    uKabur.arah.value.set(x, y);
    uKabur.saring.value = saring;
    renderer.setRenderTarget(ke);
    renderer.render(kabur, camera);
  };

  // w, h = ukuran jendela (piksel CSS)
  const ukur = (w, h, dpr) => {
    target.setSize(w * dpr, h * dpr);
    uniforms.ukuran.value.set(w * dpr, h * dpr);
    a.setSize(w >> 2, h >> 2);
    b.setSize(w >> 2, h >> 2);
    c.setSize(w >> 3, h >> 3);
    d.setSize(w >> 3, h >> 3);
  };

  // gambar ke layar; pulau 0..1 = kekuatan efek pulau besar
  const gambar = (pulau) => {
    uniforms.pulau.value = pulau;
    // di pulau kecil cuma warna pekat yang silau, biar kulit di foto aman
    uKabur.jenuhMin.value = kecil.bobot.value > 0.5 ? 0.52 : 0.3;
    if (pulau > 0 || kecil.bobot.value > 0) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      sapu(target.texture, b, 4 / w, 0, 1);
      sapu(b.texture, a, 0, 4 / h);
      sapu(a.texture, d, 10 / w, 0);
      sapu(d.texture, c, 0, 10 / h);
      sapu(c.texture, d, 22 / w, 0); // sekali lagi, biar pendarnya melebar halus
      sapu(d.texture, c, 0, 22 / h);
    }
    renderer.setRenderTarget(null);
    renderer.render(layar, camera);
  };

  return { target, ukur, gambar };
}
