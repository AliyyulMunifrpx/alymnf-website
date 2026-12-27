import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { DURASI_BERDIRI, KARAKTER, KULIT, TINGGI } from "./data.js";

const JALUR = 0.55; // posisi z saat berdiri di depan sofa
const DURASI_DUDUK = 0.55; // detik
const LAJU_MASUK = 1.25; // kecepatan jalan saat web pertama dibuka
// tepuk dua kali untuk membuka detail: [detik, lebar bukaan tangan (radian)]
const TEPUKAN = [
  [0, 0.34],
  [0.22, 0.34],
  [0.32, 0],
  [0.44, 0.3],
  [0.54, 0],
  [0.68, 0],
];
const TERBUKA = 0.58; // detik: panel keluar tepat setelah tepukan kedua
const SELESAI = 1.05; // detik: tangan sudah kembali

const bukaTepuk = (t) => {
  const i = TEPUKAN.findIndex(([waktu]) => waktu > t);
  if (i <= 0) return i === 0 ? TEPUKAN[0][1] : 0;
  const [a, dari] = TEPUKAN[i - 1];
  const [b, ke] = TEPUKAN[i];
  const k = (t - a) / (b - a);
  // membuka pelan di awal, menepuk makin cepat
  return THREE.MathUtils.lerp(dari, ke, ke < dari ? k * k : 1 - (1 - k) ** 2);
};

// Model ini tidak punya ekspresi bawaan, jadi senyum dan kedip dibuat
// dengan menggeser titik wajah. Angkanya khusus untuk model anime ini.
const SENYUM = (x, y) => {
  const sudut = Math.exp(
    -((Math.abs(x) - 1.4) ** 2 + (y - 131.4) ** 2) / 0.8 ** 2,
  );
  return [Math.sign(x) * 0.25 * sudut, 0.45 * sudut, 0];
};
// mulut terbuka saat ketawa: rahang turun, bibir atas naik sedikit
const TAWA = (x, y) => {
  const dekat = Math.exp(-((x / 1.5) ** 4));
  if (y < 131.42)
    return [0, -0.95 * dekat * Math.exp(-(((131.4 - y) / 1.6) ** 2)), 0];
  return [0, 0.25 * dekat * Math.exp(-(((y - 131.4) / 0.5) ** 2)), 0];
};
// titik di sekitar mata ditarik ke satu garis (garis kelopak tertutup)
const tutup = (lebar, tinggi, sisa) => (x, y) => {
  const jauh = Math.hypot((Math.abs(x) - 3.45) / lebar, (y - 136.4) / tinggi);
  const w = y > 138.8 ? 0 : THREE.MathUtils.clamp((1.45 - jauh) / 0.4, 0, 1); // alis tidak ikut
  return [0, (135.9 - y) * (1 - sisa) * w, 0];
};
const KEDIP = {
  Face: tutup(1.65, 1.15, 0),
  EyeBrowsTransparent: tutup(2.4, 1.7, 0.15),
  eyes: tutup(2.4, 1.9, 0),
};

function pasangEkspresi(mesh) {
  const geo = mesh.geometry.clone();
  const p = geo.attributes.position;
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = [
    SENYUM,
    KEDIP[mesh.material.name],
    mesh.material.name === "eyes" ? () => [0, 0, 0] : TAWA,
  ].map((bentuk) => {
    const geser = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++)
      geser.set(bentuk(p.getX(i), p.getY(i)), i * 3);
    return new THREE.BufferAttribute(geser, 3);
  });
  mesh.geometry = geo;
  mesh.updateMorphTargets();
}

// cari tulang berdasarkan awalan namanya
function cari(model, nama) {
  let hasil;
  model.traverse((o) => {
    if (!hasil && o.isBone && o.name.startsWith(`${nama}_`)) hasil = o;
  });
  return hasil;
}

const posisi = (model, nama) =>
  cari(model, nama).getWorldPosition(new THREE.Vector3());

// putar tulang supaya mengarah dari `nama` ke `ujung` sesuai `arah`
function arahkan(model, nama, ujung, arah) {
  model.updateMatrixWorld(true);
  const tulang = cari(model, nama);
  const sekarang = posisi(model, ujung).sub(posisi(model, nama)).normalize();
  const putar = new THREE.Quaternion().setFromUnitVectors(
    sekarang,
    new THREE.Vector3(...arah).normalize(),
  );
  const dunia = tulang
    .getWorldQuaternion(new THREE.Quaternion())
    .premultiply(putar);
  const induk = tulang.parent
    .getWorldQuaternion(new THREE.Quaternion())
    .invert();
  tulang.quaternion.copy(induk.multiply(dunia));
}

// nama tulang -> [ujungnya, arah saat berdiri, arah saat duduk]; x = 1 kiri, -1 kanan
const POSE = (s, x) => [
  [`thigh_stretch${s}`, `leg_stretch${s}`, [0, -1, 0], [0.06 * x, 0.02, 1]],
  [`leg_stretch${s}`, `foot${s}`, [0, -1, 0], [0, -1, 0.12]],
  [`foot${s}`, `toes_01${s}`, [0, -0.5, 1], [0.05 * x, -0.6, 1]],
  [
    `arm_stretch${s}`,
    `forearm_stretch${s}`,
    [0.22 * x, -1, 0],
    [0.2 * x, -1, 0.05],
  ],
  [
    `forearm_stretch${s}`,
    `hand${s}`,
    [0.08 * x, -1, 0.15],
    [-0.25 * x, -0.55, 0.8],
  ],
  [`hand${s}`, `c_middle1${s}`, [0, -1, 0.1], [-0.2 * x, -0.25, 1]],
];

// atur lengan supaya kedua telapak bertemu di depan dada
function poseTepuk(model, s, x) {
  model.updateMatrixWorld(true);
  const bahu = posisi(model, `arm_stretch${s}`);
  const siku = posisi(model, `forearm_stretch${s}`);
  const atas = siku.distanceTo(bahu);
  const bawah = posisi(model, `hand${s}`).distanceTo(siku);
  const tuju = new THREE.Vector3(0.035 * x, bahu.y - 0.14, bahu.z + 0.27);
  const arah = tuju.clone().sub(bahu);
  const jarak = Math.min(arah.length(), atas + bawah - 0.001);
  arah.normalize();
  const a = (atas ** 2 - bawah ** 2 + jarak ** 2) / (2 * jarak);
  const luar = new THREE.Vector3(x, -0.7, 0).projectOnPlane(arah).normalize();
  const sikuBaru = arah
    .clone()
    .multiplyScalar(a)
    .addScaledVector(luar, Math.sqrt(Math.max(0, atas ** 2 - a ** 2)));
  arahkan(model, `arm_stretch${s}`, `forearm_stretch${s}`, sikuBaru.toArray());
  model.updateMatrixWorld(true);
  arahkan(
    model,
    `forearm_stretch${s}`,
    `hand${s}`,
    tuju.clone().sub(bahu).sub(sikuBaru).toArray(),
  );
  arahkan(model, `hand${s}`, `c_middle1${s}`, [-0.1 * x, 0.75, 0.65]);

  // putar telapak supaya saling berhadapan; arahnya dibaca dari tulang jari
  const sumbu = (dari, ke) =>
    posisi(model, ke).sub(posisi(model, dari)).normalize();
  const selisih = (jari) => {
    model.updateMatrixWorld(true);
    const buku = posisi(model, `c_index1${s}`).sub(
      posisi(model, `c_pinky1${s}`),
    );
    const kini = jari
      .clone()
      .cross(buku)
      .multiplyScalar(x)
      .projectOnPlane(jari)
      .normalize();
    const mau = new THREE.Vector3(-x, 0, 0).projectOnPlane(jari).normalize();
    return Math.atan2(jari.dot(kini.clone().cross(mau)), kini.dot(mau));
  };
  const pelintir = (nama, poros, sudut) => {
    const t = cari(model, nama);
    const dunia = t
      .getWorldQuaternion(new THREE.Quaternion())
      .premultiply(new THREE.Quaternion().setFromAxisAngle(poros, sudut));
    t.quaternion.copy(
      t.parent
        .getWorldQuaternion(new THREE.Quaternion())
        .invert()
        .multiply(dunia),
    );
  };

  // sebagian puntiran di lengan bawah supaya pergelangan tidak terpelintir
  model.updateMatrixWorld(true);
  const jariAwal = sumbu(`hand${s}`, `c_middle1${s}`);
  pelintir(
    `forearm_stretch${s}`,
    sumbu(`forearm_stretch${s}`, `hand${s}`),
    selisih(jariAwal) * 0.6,
  );
  arahkan(model, `hand${s}`, `c_middle1${s}`, [-0.1 * x, 0.75, 0.65]);
  model.updateMatrixWorld(true);
  const jari = sumbu(`hand${s}`, `c_middle1${s}`);
  pelintir(`hand${s}`, jari, selisih(jari));
}

function siapkan(asli) {
  const model = clone(asli);
  const wajah = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (o.material.name in KEDIP) {
      pasangEkspresi(o);
      wajah.push(o);
    }
    o.material = o.material.clone();
    o.material.toneMapped = false;
    o.geometry.computeBoundingBox();
    if (o.material.name === "Face" || o.geometry.boundingBox.max.x > 55)
      o.material.color.set(o.material.name === "Face" ? KULIT : "#ffeee6");
  });

  const skala = new THREE.Group();
  skala.add(model);
  model.updateMatrixWorld(true);
  const tinggi =
    (posisi(model, "headx").y - posisi(model, "toes_01l").y) / 0.84;
  skala.scale.setScalar(TINGGI / tinggi);

  skala.updateMatrixWorld(true);

  // rekam rotasi tulang untuk pose duduk, tepuk tangan, lalu pose berdiri
  const daftar = [...POSE("l", 1), ...POSE("r", -1)];
  daftar.forEach(([n, u, , duduk]) => arahkan(skala, n, u, duduk));
  const pose = {};
  daftar.forEach(
    ([n]) => (pose[n] = { duduk: cari(skala, n).quaternion.clone() }),
  );
  for (const [s, x] of [
    ["l", 1],
    ["r", -1],
  ]) {
    poseTepuk(skala, s, x);
    for (const n of [`arm_stretch${s}`, `forearm_stretch${s}`, `hand${s}`])
      pose[n].tepuk = cari(skala, n).quaternion.clone();
  }
  daftar.forEach(([n, u, berdiri]) => arahkan(skala, n, u, berdiri));
  skala.updateMatrixWorld(true);

  const sumbuDunia = [
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, 1),
  ];
  const q = new THREE.Quaternion();
  const tulang = {};
  for (const nama of [...Object.keys(pose), "spine_02x", "headx"]) {
    const t = cari(skala, nama);
    const balik = t.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    const sumbu = sumbuDunia.map((v) => v.clone().applyQuaternion(balik));
    const berdiri = t.quaternion.clone();
    const duduk = pose[nama]?.duduk ?? berdiri;
    // e: 0 = berdiri, 1 = duduk, lalu ditambah putaran x, y, z
    // tepuk: 0..1 = seberapa jauh lengan pindah ke pose tepuk tangan
    const tangan = pose[nama]?.tepuk;
    tulang[nama] = (e, x = 0, y = 0, z = 0, tepuk = 0) => {
      t.quaternion.slerpQuaternions(berdiri, duduk, e);
      if (tangan) t.quaternion.slerp(tangan, tepuk);
      [x, y, z].forEach((a, i) =>
        t.quaternion.premultiply(q.setFromAxisAngle(sumbu[i], a)),
      );
    };
  }

  // pinggul dijadikan titik pusat supaya karakter berputar di tempat
  const pinggul = posisi(skala, "thigh_stretchl")
    .add(posisi(skala, "thigh_stretchr"))
    .multiplyScalar(0.5);
  const tinggiPinggul = pinggul.y - posisi(skala, "toes_01l").y + 0.03;
  skala.position.sub(pinggul);
  const akar = new THREE.Group();
  akar.add(skala);
  return { akar, tulang, wajah, tinggiPinggul };
}

// bulatan gelap yang memudar, untuk bayangan di bawah karakter
function buatBulatan() {
  const kanvas = document.createElement("canvas");
  kanvas.width = kanvas.height = 128;
  const c = kanvas.getContext("2d");
  const gradasi = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradasi.addColorStop(0, "rgba(0,0,0,0.45)");
  gradasi.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = gradasi;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(kanvas);
}

// geser: info carousel dari Adegan, tempat: posisi duduk di tiap sofa
export default function Karakter({
  geser,
  aktif,
  tempat,
  warna,
  minta,
  onTepuk,
  onDuduk,
}) {
  const asli = useGLTF(KARAKTER).scene;
  const { akar, tulang, wajah, tinggiPinggul } = useMemo(
    () => siapkan(asli),
    [asli],
  );
  const bulatan = useMemo(buatBulatan, []);
  const bayangan = useRef();
  const sapa = useRef({ t: 0, sudahBuka: false });
  const diri = useRef({
    x: null,
    duduk: 0,
    langkah: 0,
    sofa: aktif,
    dari: null,
    hadap: 0,
    masuk: true, // sedang jalan masuk dari kiri
    awal: true, // belum pernah duduk
  });

  // reaksi setelah warna diganti; ditunda sebentar karena color picker berubah terus
  const reaksi = useRef({ warna, tunda: null, t: null, sisi: 1 });
  useEffect(() => {
    const r = reaksi.current;
    if (r.warna === warna) return;
    r.warna = warna;
    if (r.t === null) r.tunda = 0.4;
  }, [warna]);

  useFrame(({ clock, camera }, dt) => {
    dt = Math.min(dt, 0.05);
    const d = diri.current;
    const { jalanGeser, diam, p: kemajuan, ke } = geser.current;
    const t = diam ? 0 : clock.elapsedTime;
    const tuju = tempat[aktif].x;
    let melangkah = 0;

    // urutan ganti sofa: berdiri -> sofa bergeser -> duduk
    // mulai tepat di luar tepi kiri layar
    d.x ??= -(geser.current.jarak - 1.3);
    if (diam)
      Object.assign(d, {
        x: tuju,
        duduk: 1,
        hadap: 0,
        sofa: aktif,
        masuk: false,
      });
    else if (d.masuk) {
      // jalan menghadap kanan, sampai di tempat lalu berputar ke depan
      const sisa = tuju - d.x;
      const maju = Math.min(LAJU_MASUK * dt, sisa);
      d.x += maju;
      d.langkah += maju * 4.5;
      melangkah = THREE.MathUtils.clamp(sisa / 0.15, 0, 1);
      const arahHadap = sisa > 0.12 ? Math.PI / 2 : 0;
      d.hadap += THREE.MathUtils.clamp(arahHadap - d.hadap, -6 * dt, 6 * dt);
      if (sisa <= 0.001 && d.hadap < 0.05)
        Object.assign(d, { x: tuju, hadap: 0, masuk: false });
    } else if (jalanGeser) {
      // sambil sofanya lewat, geser sedikit ke tempat duduk yang baru
      d.duduk = 0;
      d.dari ??= d.x;
      const jauh = tuju - d.dari;
      d.x = d.dari + jauh * THREE.MathUtils.smoothstep(kemajuan, 0, 1);
      melangkah =
        Math.min(1, Math.abs(jauh) / 0.5) *
        Math.sin(Math.PI * Math.min(1, kemajuan));
      d.langkah += dt * 11;
    } else if (ke !== aktif)
      d.duduk = Math.max(0, d.duduk - dt / DURASI_BERDIRI);
    else {
      d.x = tuju;
      d.dari = null;
      d.sofa = aktif;
      d.duduk = Math.min(1, d.duduk + dt / DURASI_DUDUK);
    }
    // sofa boleh bergeser setelah karakternya berdiri tegak
    geser.current.berdiri = d.duduk === 0;

    const e = THREE.MathUtils.smoothstep(d.duduk, 0, 1);
    const santai = d.duduk === 1 ? 1 : 0;
    const p = d.langkah;

    // saat duduk, karakter ikut berputar bersama sofanya
    const sudut = geser.current.sudut[d.sofa] ?? 0;
    const poros = geser.current.poros[d.sofa] ?? 0;
    const putar = sudut * e;
    const duduk = tempat[d.sofa];
    const dz = duduk.z - poros;
    const kursiX = duduk.x * Math.cos(sudut) + dz * Math.sin(sudut);
    const kursiZ = poros - duduk.x * Math.sin(sudut) + dz * Math.cos(sudut);
    // urutan reaksi: lirik sofa -> hadap kamera -> ketawa + tepuk tangan
    const r = reaksi.current;

    // detail: menepuk setelah duduk dan sofanya menghadap depan
    const tp = sapa.current;
    const siap =
      d.duduk === 1 &&
      Math.abs(d.x - tuju) < 0.001 &&
      d.sofa === aktif &&
      Math.abs(Math.sin(sudut / 2)) < 0.02;
    if (!minta) Object.assign(tp, { t: 0, sudahBuka: false });
    else if (siap || tp.t > 0)
      tp.t = diam ? SELESAI : Math.min(SELESAI, tp.t + dt);
    if (minta && !tp.sudahBuka && tp.t >= TERBUKA) {
      tp.sudahBuka = true;
      onTepuk();
    }
    const angkat =
      THREE.MathUtils.smoothstep(tp.t, 0, 0.24) *
      (1 - THREE.MathUtils.smoothstep(tp.t, 0.72, SELESAI));
    const lebar = bukaTepuk(tp.t) * angkat;

    if (minta) Object.assign(r, { t: null, tunda: null });
    else if (diam || jalanGeser || Math.abs(d.x - tuju) > 0.001)
      Object.assign(r, { t: null, tunda: diam ? null : r.tunda });
    else if (d.duduk === 1 && r.tunda !== null) {
      r.tunda -= dt;
      if (r.tunda <= 0)
        Object.assign(r, {
          t: 0,
          tunda: null,
          sisi: Math.random() < 0.5 ? -1 : 1,
        });
    }
    if (r.t !== null && (r.t += dt) > 4.6) r.t = null;
    const antara = (a, b) =>
      r.t === null
        ? 0
        : THREE.MathUtils.smoothstep(r.t, a, a + 0.35) *
          (1 - THREE.MathUtils.smoothstep(r.t, b - 0.35, b));
    const lirik = antara(0, 1);
    const senang = antara(0.8, 3.6);
    const goyang = senang * Math.sin((r.t ?? 0) * 6);
    const buka = senang * 0.2 * (1 - Math.cos((r.t ?? 0) * 15)); // tangan buka-tutup

    akar.position.set(
      d.x + e * (kursiX - duduk.x),
      THREE.MathUtils.lerp(
        tinggiPinggul + melangkah * 0.025 * Math.abs(Math.cos(p)),
        duduk.y + 0.06 * TINGGI,
        e,
      ),
      THREE.MathUtils.lerp(JALUR, kursiZ, e),
    );
    if (d.awal && d.duduk === 1) {
      d.awal = false;
      onDuduk();
    }
    akar.rotation.y = d.hadap + putar;
    bayangan.current.position.set(akar.position.x, 0.002, akar.position.z);
    // sofa baru bisa diputar setelah karakternya duduk di situ
    geser.current.bolehPutar =
      d.duduk === 1 && Math.abs(d.x - tuju) < 0.001 && d.sofa === aktif;

    for (const [s, fase] of [
      ["l", 0],
      ["r", Math.PI],
    ]) {
      const ayun = melangkah * Math.sin(p + fase);
      const lutut = melangkah * Math.max(0, -Math.cos(p + fase));
      tulang[`thigh_stretch${s}`](e, 0.45 * ayun);
      // saat duduk santai kakinya berayun bergantian
      tulang[`leg_stretch${s}`](
        e,
        0.9 * lutut - santai * (0.2 + 0.22 * Math.cos(t * 3 + fase)),
      );
      tulang[`foot${s}`](e);
      const x = s === "l" ? 1 : -1;
      tulang[`arm_stretch${s}`](
        e,
        -0.35 * ayun,
        x * (buka + lebar),
        0,
        Math.max(senang, angkat),
      );
      tulang[`forearm_stretch${s}`](e, 0, 0, 0, Math.max(senang, angkat));
      tulang[`hand${s}`](e, 0, 0, 0, Math.max(senang, angkat));
    }
    tulang.spine_02x(
      e,
      0.14 * lirik,
      0.25 * r.sisi * lirik,
      santai * 0.025 * Math.sin(t * 1.7) + 0.14 * goyang,
    );
    // arah kamera dilihat dari badan karakter, dibatasi supaya leher tidak terpelintir
    const keKamera =
      Math.atan2(camera.position.x - akar.position.x, camera.position.z) -
      putar;
    const tengok = THREE.MathUtils.clamp(
      Math.atan2(Math.sin(keKamera), Math.cos(keKamera)),
      -0.9,
      0.9,
    );
    const tenang = santai * (1 - Math.max(lirik, senang, angkat));
    tulang.headx(
      e,
      tenang * 0.04 * Math.sin(t * 2.3) + 0.45 * lirik - 0.1 * senang,
      tenang * 0.22 * Math.sin(t * 0.7) +
        0.6 * r.sisi * lirik +
        tengok * Math.max(senang, angkat),
      tenang * 0.1 * Math.sin(t * 1.7) + 0.16 * goyang,
    );

    const fase = t % 3.2; // kedip tiap 3,2 detik
    const kedip = fase > 3 ? Math.sin(((fase - 3) / 0.2) * Math.PI) : 0;
    for (const mesh of wajah) {
      mesh.morphTargetInfluences[0] = 0.8 + 0.2 * Math.sin(t * 0.9);
      mesh.morphTargetInfluences[1] = Math.max(
        kedip * (1 - senang),
        0.95 * senang,
      ); // mata merem senang
      mesh.morphTargetInfluences[2] =
        senang * (0.8 + 0.2 * Math.sin((r.t ?? 0) * 12));
    }
  });

  return (
    <>
      <primitive object={akar} />
      <mesh ref={bayangan} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.8, 0.6]} />
        <meshBasicMaterial map={bulatan} transparent depthWrite={false} />
      </mesh>
    </>
  );
}

useGLTF.preload(KARAKTER);
