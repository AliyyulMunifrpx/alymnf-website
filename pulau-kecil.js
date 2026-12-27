import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { JUMLAH_LENTERA, TINGGI } from "./components/bg/konstanta.js";

// ===== Setelan pulau kecil =====
const FOTO_PULAU = "/assets/work/4.webp"; // foto di dalam frame
const Z = -252; // posisi frame di lintasan
const TANAH2 = -21; // permukaan pulau kecil
const TINGGI_FRAME = 5.5;
const MIRING_FRAME = 0.25; // radian, bertumpu di sudut kanan bawah
const UNGU_KRISTAL = "#a54dff";
const TERANG_KRISTAL = 1.4;

// jalur kamera: [jarak dari frame (minus = belum sampai), ke kanan, ke atas]
const JALUR = [
  [-55, 0, 0],
  [-36, 2, -0.4],
  [-22, 5.5, -1.6],
  [-12, 4.2, -1.5],
  [0, -5.5, -0.6],
  [9, -4.5, -0.2],
  [28, 0, 0],
];

// kurva halus lewat semua titik, jadi kamera ga pernah patah atau berhenti
function jalur(d, k) {
  const n = JALUR.length;
  if (d <= JALUR[0][0] || d >= JALUR[n - 1][0]) return 0;
  let i = 0;
  while (d > JALUR[i + 1][0]) i++;
  const miring = (j) =>
    j === 0 || j === n - 1
      ? 0
      : (JALUR[j + 1][k] - JALUR[j - 1][k]) /
        (JALUR[j + 1][0] - JALUR[j - 1][0]);
  const h = JALUR[i + 1][0] - JALUR[i][0];
  const u = (d - JALUR[i][0]) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * JALUR[i][k] +
    (u3 - 2 * u2 + u) * h * miring(i) +
    (-2 * u3 + 3 * u2) * JALUR[i + 1][k] +
    (u3 - u2) * h * miring(i + 1)
  );
}

const VERT = `
varying vec2 vUv;
varying vec3 vDunia;
void main() {
  vUv = uv;
  vec4 dunia = modelMatrix * vec4(position, 1.0);
  vDunia = dunia.xyz;
  gl_Position = projectionMatrix * viewMatrix * dunia;
}`;

// tekstur + cahaya dari dua kristal. pancar = cahaya dari benda itu sendiri
const FRAG = `
uniform sampler2D peta;
uniform vec3 ungu, lampu1, lampu2;
uniform float dasar, pancar;
varying vec2 vUv;
varying vec3 vDunia;
void main() {
  vec3 tekstur = texture2D(peta, vUv).rgb;
  vec3 N = normalize(cross(dFdx(vDunia), dFdy(vDunia)));
  vec3 cahaya = vec3(dasar);
  vec3 a = lampu1 - vDunia, b = lampu2 - vDunia;
  cahaya += ungu * max(dot(N, normalize(a)), 0.0) * 30.0 / (30.0 + dot(a, a));
  cahaya += ungu * max(dot(N, normalize(b)), 0.0) * 30.0 / (30.0 + dot(b, b));
  gl_FragColor = vec4(tekstur * cahaya + ungu * pancar * (0.35 + tekstur.r), 1.0);
}`;

export function buatPulauKecil(alat) {
  const { scene, rel, simpan, bahan, bahanTanah, bahanTanaman, bongkar } = alat;
  const { geoPulau, geoKerikil, bohlam, lampuPos, lampuWarna, selesai } = alat;
  const panjang = rel.getLength();

  let t = 0;
  while (t < 1 && rel.getPointAt(t).z > Z) t += 0.001;
  const sFrame = t * panjang;
  const xF = rel.getPointAt(t).x;

  // pulau & batu
  const tanah = bahanTanah("#332b40");
  const pulau = new THREE.Mesh(geoPulau, tanah);
  pulau.scale.set(0.65, 0.6, 0.22);
  pulau.position.set(xF, TANAH2, Z);
  scene.add(pulau);

  const batu = (x, z, besar) => {
    const m = new THREE.Mesh(geoKerikil, tanah);
    m.position.set(xF + x, TANAH2 + besar * 0.35, Z + z);
    m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    m.scale.set(besar, besar * (0.7 + Math.random() * 0.4), besar);
    scene.add(m);
  };
  for (let i = 0; i < 55; i++) {
    const sisi = Math.random() < 0.5 ? -1 : 1;
    batu(
      sisi * (7.5 + Math.random() * 6),
      (Math.random() - 0.5) * 30,
      0.25 + Math.random() ** 3 * 1.4,
    );
  }

  // dua batu besar dengan kristal mengapung di atasnya
  const ungu = new THREE.Color().setStyle(
    UNGU_KRISTAL,
    THREE.LinearSRGBColorSpace,
  );
  const kristal = [
    [-10, -2],
    [9, -5],
  ].map(([x, z], i) => {
    batu(x, z, 2.8);
    const grup = new THREE.Group();
    grup.position.set(xF + x, TANAH2 + 7, Z + z);
    const pendar = bohlam(ungu, 7);
    pendar.material.opacity = 0.5;
    grup.add(pendar);
    scene.add(grup);
    const no = JUMLAH_LENTERA + 3 + i;
    lampuPos[no].set(xF + x, TANAH2 + 7, Z + z, 16);
    lampuWarna[no].copy(ungu).multiplyScalar(TERANG_KRISTAL);
    return grup;
  });

  const cahaya = {
    ungu: { value: ungu },
    lampu1: { value: kristal[0].position.clone() },
    lampu2: { value: kristal[1].position.clone() },
  };
  const bersinar = (peta, dasar, pancar) =>
    bahan({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        ...cahaya,
        peta: { value: peta },
        dasar: { value: dasar },
        pancar: { value: pancar },
      },
      side: THREE.DoubleSide,
    });
  // lapisan akhir ga konversi warna, jadi tekstur dipakai apa adanya
  const pakaiAsli = (model, dasar, pancar) =>
    model.traverse((o) => {
      if (!o.isMesh) return;
      const peta = o.material.map;
      peta.colorSpace = THREE.NoColorSpace;
      simpan(peta);
      simpan(o.material);
      simpan(o.geometry);
      o.material = bersinar(peta, dasar, pancar);
    });

  const pemuat = new GLTFLoader();
  pemuat.load("/metallic_crystal_frame.glb", ({ scene: model }) => {
    if (selesai()) return;
    pakaiAsli(model, 0.5, 0.35);
    const kotak = new THREE.Box3().setFromObject(model);
    const skala = 4 / (kotak.max.y - kotak.min.y);
    model.scale.setScalar(skala);
    model.position
      .copy(kotak.getCenter(new THREE.Vector3()))
      .multiplyScalar(-skala);
    kristal.forEach((grup) => grup.add(model.clone()));
  });

  // frame miring, titik putarnya di sudut kanan bawah
  const pusatFrame = new THREE.Vector3(xF, TANAH2 + 3.2, Z);
  pemuat.load("/photoframe.glb", ({ scene: model }) => {
    if (selesai()) return;
    pakaiAsli(model, 0.55, 0);
    model.updateMatrixWorld(true);
    let kanvas;
    model.traverse((o) => {
      if (o.isMesh && o.name.includes("canvas")) kanvas = o;
    });
    const kotak = new THREE.Box3().setFromObject(model);
    const ukuran = kotak.getSize(new THREE.Vector3());
    const skala = TINGGI_FRAME / ukuran.y;

    // kanvas asli diganti bidang berisi foto
    const kk = new THREE.Box3().setFromObject(kanvas);
    const uk = kk.getSize(new THREE.Vector3());
    kanvas.visible = false;
    const geoFoto = simpan(new THREE.PlaneGeometry(uk.x, uk.y));
    const foto = simpan(
      new THREE.TextureLoader().load(FOTO_PULAU, (tx) => {
        // dipotong tengah seperti object-cover
        const beda = uk.x / uk.y / (tx.image.width / tx.image.height);
        tx.repeat.set(Math.min(beda, 1), Math.min(1 / beda, 1));
        tx.offset.set((1 - tx.repeat.x) / 2, (1 - tx.repeat.y) / 2);
        tx.updateMatrix();
        const uv = geoFoto.attributes.uv;
        const v = new THREE.Vector2();
        for (let i = 0; i < uv.count; i++) {
          v.fromBufferAttribute(uv, i).applyMatrix3(tx.matrix);
          uv.setXY(i, v.x, v.y);
        }
        uv.needsUpdate = true;
      }),
    );
    const bidang = new THREE.Mesh(geoFoto, bersinar(foto, 0.95, 0));
    kk.getCenter(bidang.position);
    bidang.position.z += 0.002;

    const isi = new THREE.Group();
    isi.add(model, bidang);
    const tengah = kotak.getCenter(new THREE.Vector3());
    // sudut kanan bawah dipindah ke titik nol
    isi.scale.setScalar(skala);
    isi.position.set(
      -kotak.max.x * skala,
      -kotak.min.y * skala,
      -tengah.z * skala,
    );
    const engsel = new THREE.Group();
    engsel.add(isi);
    engsel.rotation.z = -MIRING_FRAME;
    const w = (ukuran.x * skala) / 2;
    const h = TINGGI_FRAME / 2;
    const geser = w * Math.cos(MIRING_FRAME) - h * Math.sin(MIRING_FRAME);
    engsel.position.set(xF + geser, TANAH2, Z);
    scene.add(engsel);
  });

  // rumput lebat
  pemuat.load("/rumput.glb", ({ scene: model }) => {
    if (selesai()) return;
    const helai = bongkar(model).map(({ geo, asli }) => {
      geo.computeBoundingBox();
      const k = geo.boundingBox;
      const c = k.getCenter(new THREE.Vector3());
      geo.translate(-c.x, -k.min.y, -c.z);
      return { geo: simpan(geo), asli, tinggi: k.max.y - k.min.y };
    });
    const skala = 1.6 / Math.max(...helai.map((h) => h.tinggi));
    const bantu = new THREE.Object3D();
    const bahanRumput = new Map();
    const JUMLAH = 900;
    helai.forEach(({ geo, asli }) => {
      if (!bahanRumput.has(asli))
        bahanRumput.set(asli, bahanTanaman(asli, 0.22));
      const banyak = Math.ceil(JUMLAH / helai.length);
      const mesh = new THREE.InstancedMesh(geo, bahanRumput.get(asli), banyak);
      for (let n = 0; n < banyak; n++) {
        const x = (Math.random() - 0.5) * 26;
        const z = (Math.random() - 0.5) * 34;
        bantu.position.set(xF + x, TANAH2 + 0.05, Z + z);
        bantu.rotation.set(0, Math.random() * 6.3, 0);
        // di jalur kamera rumputnya lebih pendek biar ga nutupin
        const rendah = Math.abs(x) < 7 ? 0.6 : 1;
        bantu.scale.setScalar(skala * rendah * (0.7 + Math.random() * 0.5));
        bantu.updateMatrix();
        mesh.setMatrixAt(n, bantu.matrix);
      }
      mesh.frustumCulled = false;
      scene.add(mesh);
    });
  });

  const arah = new THREE.Vector3();
  const halus = THREE.MathUtils.smoothstep;
  return {
    // memperlambat (tanpa berhenti) di sekitar frame
    lambat(s) {
      const x = (s - sFrame + 14) / 14;
      return s - 14 * 0.55 * x * Math.exp(-x * x);
    },
    // dipanggil tiap frame: geser kamera dari lintasan & toleh ke frame
    kamera(camera, keDepan, s, detik) {
      kristal.forEach((grup, i) => {
        grup.rotation.y = detik * 0.6 + i * 2;
        grup.position.y = TANAH2 + 7 + Math.sin(detik * 0.9 + i * 3) * 0.4;
      });
      const d = s - sFrame;
      camera.position.x += jalur(d, 1);
      camera.position.y += jalur(d, 2) * TINGGI;
      const bobot = halus(d, -50, -26) * (1 - halus(d, -9, 4));
      if (bobot > 0) {
        arah.subVectors(pusatFrame, camera.position).normalize();
        keDepan.lerp(arah, bobot).normalize();
      }
    },
  };
}
