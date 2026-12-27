import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { TINGGI } from "./konstanta.js";
import { buatKapsulLava } from "./kapsul-lava.js";
import { buatAsap } from "./asap.js";
import { fragPbr } from "./pbr-malam.js";
import { buatAirTerjun } from "./air-terjun.js";
import { bahanKristal } from "./kristal.js";
// ===== Setelan pulau kecil =====
const FOTO_PULAU = "/assets/munif.png"; // foto di dalam frame
const Z = -252; // posisi frame di lintasan
const TANAH2 = -21; // permukaan pulau kecil
const TINGGI_FRAME = 5.5;
const MIRING_FRAME = 0.25; // radian, bertumpu di sudut kanan bawah
const UNGU_KRISTAL = "#a54dff";
const SOROT = 1.25; // terang lampu sorot ke foto
const RADIUS_SOROT = 7; // lebar kolam cahaya di tanah
const REDUP = 0.07; // terang di luar sorotan
const TERANG_UNGU = 0.7; // ungu dari belakang, cuma di tepi benda
const TINGGI_RUMPUT_PULAU = 1.6;
const JUMLAH_RUMPUT = 420;
const LEBAR_SANCTUARY = 30;
const LEBAR_GERBANG = 6.4; // bukaan di tengah pilar buat tali & kamera
const PLATFORM = "/circle_platfrom_cobblestone_textured.glb";
const LEBAR_PLATFORM = 13; // cuma alas buat frame
const ALAS = TANAH2 + 0.35; // permukaan atas platform
const TINGGI_AIR = TANAH2 + 0.12; // harus di bawah permukaan platform
const TERANG_BATU = 1.6;
const MODEL_BATU = [1, 2, 3, 4, 5].map((n) => `/batu${n}.glb`);
// batu ditata manual: [kiri-kanan, depan-belakang, besar]
const TATA_BATU = [
  [-9, -3, 2.4],
  [9, -3, 2.4],
  [-11.5, -1, 1.2],
  [-7.8, -5.5, 0.9],
  [11.2, -0.5, 1.3],
  [8, -6, 0.8],
  [-8.5, 9, 1.5],
  [-10, 11, 0.7],
  [10, 8, 1.8],
  [8, 11, 0.6],
  [-7, 2, 0.45],
  [7.2, 3.5, 0.5],
  [-5.8, -7, 0.55],
  [6.2, -7.5, 0.4],
];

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
const FRAG = fragPbr({
  radius: (RADIUS_SOROT * RADIUS_SOROT).toFixed(1),
  redup: REDUP.toFixed(3),
  sorot: SOROT.toFixed(2),
  ungu: TERANG_UNGU.toFixed(2),
});
export function buatPulauKecil(alat) {
  const { scene, rel, simpan, bahan, bahanTanaman, bongkar } = alat;
  const { geoPulau, selesai } = alat;
  const panjang = rel.getLength();

  let t = 0;
  while (t < 1 && rel.getPointAt(t).z > Z) t += 0.001;
  const sFrame = t * panjang;
  const xF = rel.getPointAt(t).x;

  const ungu = new THREE.Color().setStyle(
    UNGU_KRISTAL,
    THREE.LinearSRGBColorSpace,
  );
  const cahaya = {
    ungu: { value: ungu },
    lampu1: { value: new THREE.Vector3(xF - 9, TANAH2 + 5.5, Z - 3) },
    lampu2: { value: new THREE.Vector3(xF + 9, TANAH2 + 5.5, Z - 3) },
    tengah: { value: xF },
    sorot: { value: new THREE.Vector3(xF, TANAH2 + 13, Z + 3) },
  };
  const bersinar = (peta, dasar, pancar, gerbang = 0, polos = 0) =>
    bahan({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        ...cahaya,

        peta: { value: peta },
        dasar: { value: dasar },
        pancar: { value: pancar },
        gerbang: { value: gerbang },
        batas: { value: 0 },
        warnai: { value: 1 },
        polos: { value: polos },
        asli: { value: 0 },
      },
      side: THREE.DoubleSide,
    });

  // pulau & batu: tekstur bintik dibikin sendiri
  const bintik = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 64 * 64; i++) {
    const n = 0.7 + Math.random() * 0.5;
    bintik.set([92 * n, 86 * n, 88 * n, 255], i * 4);
  }
  const teksturBatu = simpan(new THREE.DataTexture(bintik, 64, 64));
  teksturBatu.wrapS = teksturBatu.wrapT = THREE.RepeatWrapping;
  teksturBatu.magFilter = THREE.LinearFilter;
  teksturBatu.needsUpdate = true;
  const tanah = bersinar(teksturBatu, 1, 0);

  // lava ungu + kapsul nama
  const lava = buatKapsulLava({
    scene,
    simpan,
    bahan,
    x: xF,
    z: Z,
    alas: ALAS,
    lebarPlatform: LEBAR_PLATFORM,
  });

  // tanah gelap, sekarang jadi dasar di bawah air
  const pulau = new THREE.Mesh(geoPulau, tanah);
  pulau.scale.set(0.65, 0.6, 0.22);
  pulau.position.set(xF, TANAH2 - 0.45, Z);
  scene.add(pulau);

  // air di sekeliling platform, tumpah di bibir pulau
  const air = buatAirTerjun({
    scene,
    simpan,
    bahan,
    geoPulau,
    sx: pulau.scale.x,
    sz: pulau.scale.z,
    pusat: new THREE.Vector3(xF, TINGGI_AIR, Z),
  });

  // batu cuma dicatat dulu, dipasang setelah modelnya dimuat
  const daftarBatu = MODEL_BATU.map(() => []);
  let nomor = 0;
  const batu = (x, z, besar) =>
    daftarBatu[nomor++ % MODEL_BATU.length].push({ x, z, besar });
  TATA_BATU.forEach(([x, z, besar]) => batu(x, z, besar));

  // dua kristal mengapung di atas batu besar
  const kristal = [-9, 9].map((x) => {
    const grup = new THREE.Group();
    grup.position.set(xF + x, TANAH2 + 5.5, Z - 3);
    scene.add(grup);
    return grup;
  });
  // pendar bulat di lubang kristal
  const titik = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 64 * 64; i++) {
    const x = (i % 64) / 31.5 - 1;
    const y = Math.floor(i / 64) / 31.5 - 1;
    const a = Math.max(0, 1 - Math.hypot(x, y));
    titik.set([215, 150, 255, 255 * a * a], i * 4);
  }
  const petaPendar = simpan(new THREE.DataTexture(titik, 64, 64));
  petaPendar.magFilter = THREE.LinearFilter;
  petaPendar.needsUpdate = true;
  const bahanPendar = simpan(
    new THREE.SpriteMaterial({
      map: petaPendar,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  kristal.forEach((grup) => {
    const pendar = new THREE.Sprite(bahanPendar);
    pendar.scale.setScalar(2); // besar pendarnya
    grup.add(pendar);
  });
  // lapisan akhir ga konversi warna, jadi tekstur dipakai apa adanya
  const pakaiAsli = (model, dasar, pancar, gerbang) =>
    model.traverse((o) => {
      if (!o.isMesh) return;
      const peta = o.material.map;
      peta.colorSpace = THREE.NoColorSpace;
      simpan(peta);
      simpan(o.material);
      simpan(o.geometry);
      o.material = bersinar(peta, dasar, pancar, gerbang);
    });
  const asap = buatAsap({ scene, bahan, simpan });
  const pemuat = new GLTFLoader();
  pemuat.load("/metallic_crystal_frame.glb", ({ scene: model }) => {
    if (selesai()) return;
    pakaiAsli(model, 1.1, 0.12);
    // ganti dengan bahan yang menyala sendiri
    model.traverse((o) => {
      if (!o.isMesh) return;
      const peta = o.material.uniforms.peta.value;
      o.material = bahanKristal({ bahan, peta, waktu: air.waktu });
    });

    const kotak = new THREE.Box3().setFromObject(model);
    const skala = 3 / (kotak.max.y - kotak.min.y);
    model.scale.setScalar(skala);
    model.position
      .copy(kotak.getCenter(new THREE.Vector3()))
      .multiplyScalar(-skala);
    kristal.forEach((grup) => grup.add(model.clone()));
  });

  // alas bulat di bawah frame
  pemuat.load(PLATFORM, ({ scene: model }) => {
    if (selesai()) return;
    pakaiAsli(model, 1, 0);
    lava.pasangLava(model);
    const kotak = new THREE.Box3().setFromObject(model);
    const c = kotak.getCenter(new THREE.Vector3());
    const sx = LEBAR_PLATFORM / (kotak.max.x - kotak.min.x);
    const sz = LEBAR_PLATFORM / (kotak.max.z - kotak.min.z);
    const sy = 4;
    model.scale.set(sx, sy, sz);
    // sedikit di bawah titik tertinggi, karena permukaannya bergerigi
    model.position.set(
      xF - c.x * sx,
      ALAS - (kotak.max.y - 0.01) * sy,
      Z - c.z * sz,
    );
    scene.add(model);
    asap.pasang(model, new THREE.Vector3(xF, ALAS, Z));
  });

  // batu
  MODEL_BATU.forEach((url, i) => {
    pemuat.load(url, ({ scene: model }) => {
      if (selesai()) return;
      model.updateMatrixWorld(true);
      let asal;
      model.traverse((o) => {
        if (o.isMesh) asal ||= o;
      });
      // dipusatkan & disamakan ukurannya (jari-jari 1)
      const geo = simpan(asal.geometry.clone().applyMatrix4(asal.matrixWorld));
      geo.center();
      geo.computeBoundingSphere();
      const r = 1 / geo.boundingSphere.radius;
      geo.scale(r, r, r);
      const peta = asal.material.map;
      peta.colorSpace = THREE.NoColorSpace;
      simpan(peta);
      simpan(asal.geometry);
      simpan(asal.material);
      const mat = bersinar(peta, TERANG_BATU, 0);
      for (const { x, z, besar } of daftarBatu[i]) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(xF + x, TANAH2 + besar * 0.35, Z + z);
        m.rotation.y = Math.random() * 6.3; // tetap rebah, cuma diputar
        m.scale.setScalar(besar * 1.15);
        scene.add(m);
      }
    });
  });

  // frame miring, titik putarnya di sudut kanan bawah
  const pusatFrame = new THREE.Vector3(xF, ALAS + 3.2, Z);
  pemuat.load("/photoframe.glb", ({ scene: model }) => {
    if (selesai()) return;
    pakaiAsli(model, 1.3, 0);
    model.traverse((o) => {
      if (o.isMesh) o.material.uniforms.asli.value = 1;
    });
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
    const bidang = new THREE.Mesh(geoFoto, bersinar(foto, 1, 0, 0, 1));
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
    engsel.position.set(xF + geser, ALAS, Z);
    scene.add(engsel);
  });

  // sanctuary di belakang pulau, sisi cekungnya menghadap kamera
  pemuat.load("/sanctuary.glb", ({ scene: model }) => {
    if (selesai()) return;
    pakaiAsli(model, 0.9, 0, LEBAR_GERBANG / 2);
    const kotak = new THREE.Box3().setFromObject(model);
    const skala = LEBAR_SANCTUARY / (kotak.max.x - kotak.min.x);
    const c = kotak.getCenter(new THREE.Vector3());
    model.scale.setScalar(skala);
    model.position.set(-c.x * skala, -kotak.min.y * skala, -c.z * skala);
    const grup = new THREE.Group();
    grup.add(model);
    grup.rotation.y = Math.PI;
    grup.position.set(xF, TANAH2, Z - 12);
    scene.add(grup);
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
    const skala = TINGGI_RUMPUT_PULAU / Math.max(...helai.map((h) => h.tinggi));
    const bantu = new THREE.Object3D();
    const bahanRumput = new Map();
    helai.forEach(({ geo, asli }) => {
      if (!bahanRumput.has(asli)) {
        const mat = bahanTanaman(asli, 0.22); // goyangnya tetap, cahayanya diganti
        mat.fragmentShader = FRAG;
        Object.assign(mat.uniforms, cahaya, {
          dasar: { value: 1 },
          pancar: { value: 0 },
          gerbang: { value: 0 },
          warnai: { value: 2.4 }, // tekstur rumput aslinya gelap
          polos: { value: 0 },
          asli: { value: 0 },
        });
        bahanRumput.set(asli, mat);
      }
      const banyak = Math.ceil(JUMLAH_RUMPUT / helai.length);
      const mesh = new THREE.InstancedMesh(geo, bahanRumput.get(asli), banyak);
      for (let n = 0; n < banyak; n++) {
        // bagian tengah kosong, biar fokus ke foto
        let x, z;
        do {
          x = (Math.random() - 0.5) * 30;
          z = (Math.random() - 0.5) * 40;
        } while ((x / 16) ** 2 + (z / 21) ** 2 > 1 || Math.abs(x) < 7);
        bantu.position.set(xF + x, TANAH2 + 0.05, Z + z);
        bantu.rotation.set(0, Math.random() * 6.3, 0);
        bantu.scale.setScalar(skala * (0.7 + Math.random() * 0.5));
        bantu.updateMatrix();
        mesh.setMatrixAt(n, bantu.matrix);
      }
      mesh.frustumCulled = false;
      scene.add(mesh);
    });
  });

  const arah = new THREE.Vector3();
  const halus = THREE.MathUtils.smoothstep;
  // data buat lapisan sinema (bloom & cahaya volumetrik)
  const sinema = {
    bobot: { value: 0 }, // 1 = kamera lagi di pulau kecil
    sorot: new THREE.Vector3(xF, ALAS, Z), // kaki berkas lampu sorot
  };

  return {
    sinema,
    atas: lava.atas,
    bersihkan: lava.bersihkan,
    // memperlambat (tanpa berhenti) di sekitar frame
    lambat(s) {
      const x = (s - sFrame + 14) / 14;
      return s - 14 * 0.55 * x * Math.exp(-x * x);
    },
    // dipanggil tiap frame: geser kamera dari lintasan & toleh ke frame
    kamera(camera, keDepan, s, detik) {
      kristal.forEach((grup, i) => {
        grup.rotation.y = detik * 0.6 + i * 2;
        grup.position.y = TANAH2 + 5.5 + Math.sin(detik * 0.9 + i * 3) * 0.4;
        cahaya[i ? "lampu2" : "lampu1"].value.copy(grup.position);
      });
      const d = s - sFrame;
      sinema.bobot.value = halus(d, -90, -50) * (1 - halus(d, 40, 75));
      air.grup.visible = d > -130 && d < 90; // hemat: pantulan cuma saat dekat
      air.waktu.value = detik;
      lava.perbarui(camera, d, detik);
      asap.waktu.value = detik;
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
