"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buatPlanetBumi } from "./planet-bumi.jsx";
import { buatKupuKupu } from "./bg/kupu-kupu.js";
import {
  ORANYE_LENTERA,
  UNGU,
  HIJAU,
  BIRU,
  ORANYE,
  TERANG_MALAM,
  TERANG_LENTERA,
  TERANG_PLANET,
  JUMLAH_LENTERA,
  POHON,
  RUMPUN,
  TINGGI_RUMPUT,
  ANGIN,
  MODEL_LENTERA,
  TINGGI_LENTERA,
  JUMLAH_LAMPU,
  FOTO,
  LEBAR_FOTO,
  TINGGI_FOTO,
  JARAK_DEPAN,
  JARAK_SAMPING,
  TANAH,
  PULAU_Z,
  PULAU_LEBAR,
  PULAU_PANJANG,
  PULAU_DALAM,
  TITIK_REL,
  WARNA_TALI,
  SINAR_TALI,
  TITIK_SINAR,
  JARAK_SINAR,
  JUMLAH_BINTANG,
  MIRING,
  TINGGI,
  LAMBAT,
  TOLEH,
  PUSAT,
  RADIUS,
  MUNCUL,
  TABRAK,
  SABUK_MULAI,
  SABUK_SELESAI,
  JUMLAH_BATU,
  MODEL_BATU,
  LEBAR_SABUK,
  TEBAL_SABUK,
  RADIUS_KURSOR,
  DORONG_KURSOR,
  ID_WORK,
  REDUP_TALI,
  REDUP_BINTANG,
} from "./bg/konstanta.js";
import { buatPulauKecil } from "./bg/pulau-kecil.js";
import { buatPrasasti } from "./bg/prasasti.js";
import { buatSorotFoto } from "./bg/sorot-foto.js";
import { buatPulauAwal, PORSI_AWAL } from "./bg/pulau-awal.js";
import { buatWarnaFilm } from "./bg/warna-film.js";
import { buatGenanganPulau } from "./bg/genangan-pulau.js";
import { PULAU_FRAG, TANAMAN_FRAG } from "./bg/pbr-besar.js";
import {
  PAPAN_VERT,
  PAPAN_FRAG,
  KABUR_FRAG,
  LAYAR_VERT,
  PULAU_VERT,
  TANAMAN_VERT,
  LENTERA_VERT,
  LENTERA_FRAG,
  BATU_VERT,
  BATU_FRAG,
  LANGIT_VERT,
  LANGIT_FRAG,
  DEBU_VERT,
  DEBU_FRAG,
  REL_VERT,
  REL_FRAG,
  BARA_VERT,
  BARA_FRAG,
  UV_VERT,
  GELOMBANG_FRAG,
  AKHIR_FRAG,
} from "./bg/shader.js";
import { buatLedakan } from "./bg/ledakan.js";

// pulau dibentuk dari bola: atas diratakan, bawah dipanjangkan jadi batu runcing
function batuPulau() {
  const geo = new THREE.SphereGeometry(1, 56, 36);
  const pos = geo.attributes.position;
  const gelombang = (x, y, z) =>
    Math.sin(x * 9.1 + z * 4.3) * Math.sin(z * 11.7 - x * 3.1 + y * 6.0) +
    0.5 * Math.sin(x * 23.0 + y * 17.0) * Math.sin(z * 29.0);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = gelombang(x, y, z);
    // permukaan atas dibuat lebar sampai ke pinggir
    const datar = Math.hypot(x, z);
    const lebar = datar > 0 ? Math.pow(datar, 0.6) / datar : 0;
    const pinggir = 1 + n * 0.12;
    pos.setXYZ(
      i,
      x * lebar * PULAU_LEBAR * pinggir,
      y >= 0
        ? n * 0.35 * Math.min(datar * 1.5, 1) // tanah agak bergelombang
        : y * PULAU_DALAM * (1 - datar * 0.45) * (1 + n * 0.35),
      z * lebar * PULAU_PANJANG * pinggir,
    );
  }
  return geo;
}

// tabel scroll -> progres: di porto melambat halus, tidak pernah berhenti
function buatPeta(awal, akhir) {
  const N = 1000;
  const halus = THREE.MathUtils.smoothstep;
  const tabel = new Float32Array(N + 1);
  for (let i = 1; i <= N; i++) {
    const q = (i - 0.5) / N;
    const diPorto =
      halus(q, awal - 0.09, awal) * (1 - halus(q, akhir, akhir + 0.09));
    tabel[i] = tabel[i - 1] + 1 + LAMBAT * diPorto;
  }
  return (gulir) => {
    const cari = gulir * tabel[N];
    let kiri = 0;
    let kanan = N;
    while (kanan - kiri > 1) {
      const tengah = (kiri + kanan) >> 1;
      if (tabel[tengah] < cari) kiri = tengah;
      else kanan = tengah;
    }
    const sisa = (cari - tabel[kiri]) / (tabel[kanan] - tabel[kiri]);
    return THREE.MathUtils.clamp((kiri + sisa) / N, 0, 1);
  };
}

// progres perjalanan -> posisi di rel (0..1)
function posisiRel(p) {
  const u = Math.min(p / TABRAK, 1);
  // 70% pertama kecepatan tetap, sisanya melambat halus sampai berhenti
  const x = Math.max(u - 0.7, 0) / 0.3;
  return ((Math.min(u, 0.7) + 0.15 * (2 * x - x * x)) / 0.85) * 0.96;
}

export function mulaiBg(canvas, target = "cerita") {
  const renderer = new THREE.WebGLRenderer({ canvas });
  const dpr = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 400);
  const buang = []; // semua yang harus di-dispose
  const simpan = (x) => (buang.push(x), x);
  const bahan = (opsi) => simpan(new THREE.ShaderMaterial(opsi));

  const rel = new THREE.CatmullRomCurve3(
    TITIK_REL.map((t) => new THREE.Vector3(...t)),
    false,
    "centripetal",
  );
  rel.arcLengthDivisions = 3000; // default 200 bikin gerak tersendat di tali panjang

  const warnaAsli = (hex) =>
    new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
  const ganti = { value: 0 }; // 0 = ungu, 1 = hijau
  const muncul3 = { value: 1 }; // pulau & foto langsung kelihatan

  // semua sumber cahaya, dipakai langit & pulau
  const lampuPos = Array.from(
    { length: JUMLAH_LAMPU },
    () => new THREE.Vector4(),
  );
  const lampuWarna = Array.from(
    { length: JUMLAH_LAMPU },
    () => new THREE.Color(0, 0, 0),
  );
  const taliTitik = Array.from(
    { length: TITIK_SINAR },
    () => new THREE.Vector3(),
  );
  const taliWarna = new THREE.Color();
  const karya = FOTO.map(() => new THREE.Vector3()); // diisi posisi foto
  const redup = { value: 1 };
  const pendar = { value: 1 };
  const senja = { value: 0 }; // 1 = benda di pulau besar ikut kemerahan
  const uLampu = {
    senja,
    karya: { value: karya },
    lampuPos: { value: lampuPos },
    lampuWarna: { value: lampuWarna },
    taliTitik: { value: taliTitik },
    taliWarna: { value: taliWarna },
  };
  const [ungu, hijau, biru, oranye, nyala] = [
    UNGU,
    HIJAU,
    BIRU,
    ORANYE,
    ORANYE_LENTERA,
  ].map(warnaAsli);

  // bola pendar kecil buat bohlamnya
  const kanvasPendar = document.createElement("canvas");
  kanvasPendar.width = kanvasPendar.height = 64;
  const g2 = kanvasPendar.getContext("2d");
  const gradasi = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradasi.addColorStop(0, "rgba(255,255,255,1)");
  gradasi.addColorStop(0.2, "rgba(255,255,255,0.7)");
  gradasi.addColorStop(1, "rgba(255,255,255,0)");
  g2.fillStyle = gradasi;
  g2.fillRect(0, 0, 64, 64);
  const teksturPendar = simpan(new THREE.CanvasTexture(kanvasPendar));
  const bohlam = (warna, besar) => {
    const sprite = new THREE.Sprite(
      simpan(
        new THREE.SpriteMaterial({
          map: teksturPendar,
          color: warna,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    sprite.scale.setScalar(besar);
    return sprite;
  };

  const langit = new THREE.Mesh(
    simpan(new THREE.SphereGeometry(200, 32, 32)),
    bahan({
      vertexShader: LANGIT_VERT,
      fragmentShader: LANGIT_FRAG,
      uniforms: uLampu,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  langit.renderOrder = -1;
  scene.add(langit);
  const waktu = { value: 0 };
  const relKuat = [];
  const warnaTali = new THREE.Color().setStyle(
    WARNA_TALI,
    THREE.LinearSRGBColorSpace,
  );
  const pipa = (radius, warna, kuat, lembut) => {
    const mesh = new THREE.Mesh(
      simpan(new THREE.TubeGeometry(rel, 1400, radius, 16, false)),
      bahan({
        vertexShader: REL_VERT,
        fragmentShader: REL_FRAG,
        uniforms: {
          warna: { value: new THREE.Color(warna) },
          kuat: { value: kuat },
          lembut: { value: lembut },
          waktu,
          panjang: { value: rel.getLength() },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    relKuat.push([mesh.material.uniforms.kuat, kuat]);
    mesh.layers.enable(1); // layer 1 = yang berpendar
    mesh.frustumCulled = false;
    scene.add(mesh);
  };
  pipa(0.08, WARNA_TALI, 1.9, 0); // inti

  // bintang disebar dalam kotak di depan kamera, diulang terus
  const pos = new Float32Array(JUMLAH_BINTANG * 3);
  const ukuran = new Float32Array(JUMLAH_BINTANG);
  const fase = new Float32Array(JUMLAH_BINTANG);
  const v = new THREE.Vector3();
  const sebar = () => (Math.random() - 0.5) * 100;
  for (let i = 0; i < JUMLAH_BINTANG; i++) {
    pos.set([sebar(), sebar(), Math.random() * 130], i * 3); // z = jarak awal
    ukuran[i] =
      Math.random() < 0.8 ? 2.5 + Math.random() * 6 : 18 + Math.random() * 30;
    fase[i] = Math.random() * 100;
  }
  const geo = simpan(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("ukuran", new THREE.BufferAttribute(ukuran, 1));
  geo.setAttribute("fase", new THREE.BufferAttribute(fase, 1));
  const maju = { value: 0 }; // jarak tempuh di rel, dari scroll
  const panjangRel = rel.getLength();
  const debu = new THREE.Points(
    geo,
    bahan({
      vertexShader: DEBU_VERT,
      fragmentShader: DEBU_FRAG,
      uniforms: { waktu, maju, ganti, redup, dpr: { value: dpr } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  debu.frustumCulled = false;
  scene.add(debu);

  // ----- tabrakan -----
  const pusat = new THREE.Vector3(...PUSAT);
  const tambah = THREE.AdditiveBlending;

  const arahKanan = new THREE.Vector3(1, -0.18, 0).normalize();
  const [kiri, kanan] = buatPlanetBumi({
    scene,
    radius: RADIUS,
    model: "/earth.glb",
    simpan,
    daftar: [
      { tepi: "#2f7dff", lawan: arahKanan },
      { tepi: "#ff3b14", lawan: arahKanan.clone().negate() },
    ],
  });
  const ledakan = buatLedakan({
    scene,
    bahan,
    simpan,
    pusat,
    radius: RADIUS,
    waktu,
    selesai: () => selesai,
  });
  // ----- pulau + bebatuan di permukaannya -----
  const bahanTanah = (warna) =>
    bahan({
      vertexShader: PULAU_VERT,
      fragmentShader: PULAU_FRAG,
      uniforms: {
        muncul: muncul3,
        dasar: { value: warnaAsli(warna) },
        ...uLampu,
      },
    });
  const bahanPulau = bahanTanah("#34363f");
  const pulau = new THREE.Mesh(simpan(batuPulau()), bahanPulau);
  pulau.position.set(0, TANAH, PULAU_Z);
  scene.add(pulau);
  const geoKerikil = simpan(new THREE.DodecahedronGeometry(1, 0));
  for (let i = 0; i < 30; i++) {
    const kerikil = new THREE.Mesh(geoKerikil, bahanPulau);
    const sisi = Math.random() < 0.5 ? -1 : 1;
    const besar = 0.2 + Math.random() ** 3 * 1.6;
    kerikil.position.set(
      sisi * (9 + Math.random() * 13), // jauhi tali & foto
      TANAH + besar * 0.3,
      PULAU_Z + (Math.random() - 0.5) * PULAU_PANJANG * 1.5,
    );
    kerikil.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    kerikil.scale.set(besar, besar * (0.6 + Math.random()), besar);
    scene.add(kerikil);
  }

  // ----- foto kecil melayang di pinggir tali -----
  const loader = new THREE.TextureLoader();
  const bidang = simpan(new THREE.PlaneGeometry(LEBAR_FOTO, TINGGI_FOTO));
  // cari posisi di tali untuk nilai z tertentu
  const cariT = (z) => {
    let t = 0;
    while (t < 1 && rel.getPointAt(t).z > z) t += 0.001;
    return t;
  };
  const berhenti = [];
  const daftarFoto = FOTO.map(({ gambar, z, sisi }) => {
    const t = cariT(z);
    berhenti.push((t * 0.85 * TABRAK) / 0.96); // kebalikan dari posisiRel

    const tDepan = t + JARAK_DEPAN / rel.getLength();
    const samping = new THREE.Vector3()
      .crossVectors(rel.getTangentAt(tDepan), THREE.Object3D.DEFAULT_UP)
      .normalize();
    const titik = rel
      .getPointAt(tDepan)
      .addScaledVector(samping, sisi * JARAK_SAMPING);
    titik.y += TINGGI;
    const mata = rel.getPointAt(t);
    mata.y += TINGGI;

    const potong = new THREE.Vector2(1, 1);
    const tekstur = simpan(
      loader.load(gambar, (tx) => {
        const beda =
          LEBAR_FOTO / TINGGI_FOTO / (tx.image.width / tx.image.height);
        potong.set(Math.min(beda, 1), Math.min(1 / beda, 1));
      }),
    );
    const mesh = new THREE.Mesh(
      bidang,
      bahan({
        vertexShader: PAPAN_VERT,
        fragmentShader: PAPAN_FRAG,
        uniforms: {
          gambar: { value: tekstur },
          potong: { value: potong },
          muncul: muncul3,
        },
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.copy(titik);
    mesh.lookAt(mata); // menghadap ke tali

    scene.add(mesh);
    return { mesh, jarak: tDepan * rel.getLength() };
  });
  daftarFoto.forEach(({ mesh }, i) => karya[i].copy(mesh.position));
  // posisi x tali di kedalaman z tertentu
  const xTali = (z) => rel.getPointAt(cariT(z)).x;

  // ----- lentera di atas tanah, kiri-kanan tali -----
  const titikLentera = [];
  const lentera = Array.from({ length: JUMLAH_LENTERA }, (_, i) => {
    const z = -12 - i * 25;
    const x = xTali(z) + (i % 2 ? 1 : -1) * 3.4;
    const tengahApi = TANAH + 0.05 + TINGGI_LENTERA * 0.52;
    const halo = bohlam(nyala, 1.7);
    halo.position.set(x, tengahApi, z);
    halo.material.opacity = 0.35;
    scene.add(halo);
    titikLentera.push(new THREE.Vector3(x, TANAH + 0.05, z));
    lampuPos[1 + i].set(x, tengahApi + 0.4, z, 9);
    return lampuWarna[1 + i];
  });

  let selesai = false;
  new GLTFLoader().load(MODEL_LENTERA, ({ scene: model }) => {
    if (selesai) return;
    const bahanAsli = new Map(); // satu shader per material
    model.traverse((o) => {
      if (!o.isMesh) return;
      const asli = o.material;
      if (!bahanAsli.has(asli)) {
        const kaca = asli.transparent;
        // lapisan akhir ga konversi warna, jadi tekstur dipakai apa adanya
        asli.map.colorSpace = THREE.NoColorSpace;
        simpan(asli.map);
        simpan(asli);
        bahanAsli.set(
          asli,
          bahan({
            vertexShader: LENTERA_VERT,
            fragmentShader: LENTERA_FRAG,
            uniforms: {
              peta: { value: asli.map },
              nyala: { value: nyala },
              kaca: { value: kaca ? 1 : 0 },
            },
            side: THREE.DoubleSide,
            transparent: kaca,
            depthWrite: !kaca,
          }),
        );
      }
      o.material = bahanAsli.get(asli);
      simpan(o.geometry);
    });
    // samakan ukuran & taruh dasarnya di titik 0
    const kotak = new THREE.Box3().setFromObject(model);
    const skala = TINGGI_LENTERA / (kotak.max.y - kotak.min.y);
    const tengah = kotak.getCenter(new THREE.Vector3());
    model.scale.setScalar(skala);
    model.position.set(
      -tengah.x * skala,
      -kotak.min.y * skala,
      -tengah.z * skala,
    );
    titikLentera.forEach((titik, i) => {
      const satu = new THREE.Group();
      satu.add(model.clone());
      satu.position.copy(titik);
      satu.rotation.y = i * 1.7;
      scene.add(satu);
    });
  });

  // ----- batu prasasti di sabuk asteroid -----
  const prasasti = buatPrasasti({
    scene,
    rel,
    simpan,
    bahan,
    bohlam,
    posisiRel,
  });

  // ----- sabuk asteroid -----
  const titikTali = rel.getSpacedPoints(600); // buat jaga jarak dari tali
  const awalSabuk = posisiRel(SABUK_MULAI);
  const akhirSabuk = posisiRel(SABUK_SELESAI);
  const bantu = new THREE.Object3D();
  const sabuk = MODEL_BATU.map((url) => {
    const data = Array.from(
      { length: Math.floor(JUMLAH_BATU / MODEL_BATU.length) },
      () => {
        const posisi = new THREE.Vector3();
        do {
          const t = THREE.MathUtils.lerp(awalSabuk, akhirSabuk, Math.random());
          posisi.copy(rel.getPointAt(t));
          posisi.x += (Math.random() - 0.5) * 2 * LEBAR_SABUK;
          posisi.y += (Math.random() - 0.5) * 2 * TEBAL_SABUK;
        } while (
          titikTali.some((a) => a.distanceTo(posisi) < 5) ||
          prasasti.halangi(posisi)
        );
        return {
          posisi,
          besar: 0.15 + Math.random() ** 4 * 1.9, // banyak kerikil, sedikit bongkahan
          putar: new THREE.Vector3().randomDirection(),
          laju: 0.1 + Math.random() * 0.5,
          fase: Math.random() * 6.3,
          dorong: new THREE.Vector3(), // geseran karena kursor
        };
      },
    );
    const kumpulan = { mesh: null, data };
    new GLTFLoader().load(url, ({ scene: model }) => {
      if (selesai) return;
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
      const mesh = new THREE.InstancedMesh(
        geo,
        bahan({
          vertexShader: BATU_VERT,
          fragmentShader: BATU_FRAG,
          uniforms: { peta: { value: peta }, ...uLampu },
          side: THREE.DoubleSide,
        }),
        data.length,
      );
      mesh.frustumCulled = false;
      scene.add(mesh);
      kumpulan.mesh = mesh;
    });
    return kumpulan;
  });

  const layarBatu = new THREE.Vector3();
  const kananKamera = new THREE.Vector3();
  const atasKamera = new THREE.Vector3();
  const sasaran = new THREE.Vector3();
  const gerakkanBatu = (detik) => {
    camera.updateMatrixWorld();
    kananKamera.setFromMatrixColumn(camera.matrixWorld, 0);
    atasKamera.setFromMatrixColumn(camera.matrixWorld, 1);
    const lebarPandang = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    for (const { mesh, data } of sabuk) {
      if (!mesh) continue; // modelnya belum selesai dimuat
      data.forEach((b, i) => {
        bantu.position.copy(b.posisi);
        bantu.position.y += Math.sin(detik * b.laju + b.fase) * 0.35;

        // batu yang di layar dekat kursor didorong menjauh
        sasaran.set(0, 0, 0);
        const jarak = bantu.position.distanceTo(camera.position);
        if (lama && jarak < 80) {
          layarBatu.copy(bantu.position).project(camera);
          const dx = (layarBatu.x - kursor.x) * camera.aspect;
          const dy = layarBatu.y - kursor.y;
          const d = Math.hypot(dx, dy);
          if (layarBatu.z < 1 && d < RADIUS_KURSOR && d > 0.001) {
            const kuat = (1 - d / RADIUS_KURSOR) ** 2 * DORONG_KURSOR;
            const geser = (kuat * RADIUS_KURSOR * jarak * lebarPandang) / d;
            sasaran
              .addScaledVector(kananKamera, dx * geser)
              .addScaledVector(atasKamera, dy * geser);
          }
        }
        b.dorong.lerp(sasaran, 0.08); // minggir & balik pelan-pelan
        bantu.position.add(b.dorong);

        bantu.quaternion.setFromAxisAngle(b.putar, b.fase + detik * b.laju);
        bantu.scale.setScalar(b.besar * 1.15);
        bantu.updateMatrix();
        mesh.setMatrixAt(i, bantu.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  // ----- pohon & rumput dari model -----
  const bahanTanaman = (asli, goyang) => {
    // lapisan akhir ga konversi warna, jadi tekstur dipakai apa adanya
    asli.map.colorSpace = THREE.NoColorSpace;
    simpan(asli.map);
    simpan(asli);
    return bahan({
      vertexShader: TANAMAN_VERT,
      fragmentShader: TANAMAN_FRAG,
      uniforms: {
        peta: { value: asli.map },
        batas: { value: asli.alphaTest || (asli.transparent ? 0.15 : 0) },
        terang: { value: goyang ? 1.6 : 1.2 }, // rumput aslinya gelap
        goyang: { value: diamkan ? 0 : goyang },
        waktu,
        ...uLampu,
      },
      side: THREE.DoubleSide,
    });
  };
  const diamkan = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pemuat = new GLTFLoader();
  // geometri tiap mesh, sudah dalam posisi model
  const bongkar = (model) => {
    const hasil = [];
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      hasil.push({ geo, asli: o.material });
    });
    return hasil;
  };

  [...new Set(POHON.map((p) => p.model))].forEach((url) => {
    pemuat.load(url, ({ scene: model }) => {
      if (selesai) return;
      // gabung mesh yang materialnya sama, biar enteng
      const perBahan = new Map();
      for (const { geo, asli } of bongkar(model)) {
        if (!perBahan.has(asli)) perBahan.set(asli, []);
        perBahan.get(asli).push(geo);
      }
      const kotak = new THREE.Box3();
      const bagian = [...perBahan].map(([asli, daftar]) => {
        const geo = simpan(mergeGeometries(daftar));
        daftar.forEach((g) => g.dispose());
        geo.computeBoundingBox();
        kotak.union(geo.boundingBox);
        return { geo, mat: bahanTanaman(asli, 0) };
      });
      const tengah = kotak.getCenter(new THREE.Vector3());
      // titik nol model dipindah ke dasar batang
      bagian.forEach(({ geo }) =>
        geo.translate(-tengah.x, -kotak.min.y, -tengah.z),
      );
      for (const p of POHON.filter((x) => x.model === url)) {
        const pohon = new THREE.Group();
        bagian.forEach(({ geo, mat }) => pohon.add(new THREE.Mesh(geo, mat)));
        pohon.scale.setScalar(p.tinggi / (kotak.max.y - kotak.min.y));
        pohon.position.set(xTali(p.z) + p.sisi * p.jarak, TANAH - 0.3, p.z);
        pohon.rotation.y = p.putar;
        scene.add(pohon);
      }
    });
  });

  // titik rumput disebar renggang, jauhi tali & lentera
  const titikRumput = [];
  for (let coba = 0; coba < 4000 && titikRumput.length < RUMPUN; coba++) {
    const z = 4 - Math.random() * 160;
    const x = xTali(Math.min(z, 0)) + (Math.random() - 0.5) * 34;
    const dekatLentera = titikLentera.some(
      (t) => Math.hypot(t.x - x, t.z - z) < 1.8,
    );
    if (Math.abs(x - xTali(Math.min(z, 0))) < 2 || dekatLentera) continue;
    titikRumput.push([x, z]);
  }
  pemuat.load("/rumput.glb", ({ scene: model }) => {
    if (selesai) return;
    const helai = bongkar(model).map(({ geo, asli }) => {
      geo.computeBoundingBox();
      const k = geo.boundingBox;
      const t = k.getCenter(new THREE.Vector3());
      geo.translate(-t.x, -k.min.y, -t.z); // tiap helai berdiri di titik nol
      return { geo: simpan(geo), asli, tinggi: k.max.y - k.min.y };
    });
    const urut = helai.map((h) => h.tinggi).sort((a, b) => a - b);
    const skala = TINGGI_RUMPUT / urut[Math.floor(urut.length * 0.75)];
    const bahanRumput = new Map();
    // tiap titik diisi 7 helai berbeda
    const isi = helai.map(() => []);
    titikRumput.forEach(([x, z], i) => {
      for (let n = 0; n < 7; n++) {
        bantu.position.set(
          x + (Math.random() - 0.5) * 1.2,
          TANAH + 0.05,
          z + (Math.random() - 0.5) * 1.2,
        );
        bantu.rotation.set(0, Math.random() * 6.3, 0);
        bantu.scale.setScalar(skala * (0.7 + Math.random() * 0.45));
        bantu.updateMatrix();
        isi[(i * 7 + n) % helai.length].push(bantu.matrix.clone());
      }
    });
    helai.forEach(({ geo, asli }, i) => {
      if (!bahanRumput.has(asli))
        bahanRumput.set(asli, bahanTanaman(asli, ANGIN));
      const mesh = new THREE.InstancedMesh(
        geo,
        bahanRumput.get(asli),
        isi[i].length,
      );
      isi[i].forEach((m, n) => mesh.setMatrixAt(n, m));
      mesh.frustumCulled = false;
      scene.add(mesh);
    });
  });

  buatSorotFoto({ scene, daftarFoto, bahan, simpan, selesai: () => selesai });
  const kecil = buatPulauKecil({
    scene,
    rel,
    simpan,
    bahan,
    bahanTanah,
    bahanTanaman,
    bongkar,
    geoPulau: pulau.geometry,
    geoKerikil,
    bohlam,
    lampuPos,
    lampuWarna,
    selesai: () => selesai,
  });
  const awalan = buatPulauAwal({ scene, simpan, bahan, waktu });
  const kupuKupu = buatKupuKupu({
    scene,
    bahan,
    simpan,
    bohlam,
    dpr,
    selesai: () => selesai,
  });
  const petaScroll = buatPeta(berhenti[0], berhenti[berhenti.length - 1]);
  // titik navigasi tak terlihat buat tombol menu
  const wadah = document.getElementById(target);
  const titikMenu = [
    // [id, jarak di rel yang dituju]
    [ID_WORK, posisiRel(berhenti[0]) * rel.getLength()],
    ["about", cariT(-252) * rel.getLength() - 14], // foto di pulau kecil
    ["service", posisiRel(SABUK_MULAI) * rel.getLength() - 6], // mulut sabuk batu
  ].map(([id, jarak]) => {
    const el = document.createElement("div");
    el.id = id;
    el.style.cssText =
      "position:absolute;left:0;width:1px;height:1px;pointer-events:none";
    wadah?.appendChild(el);
    return { el, jarak };
  });
  const taruhJangkar = () => {
    if (!wadah) return;
    for (const { el, jarak } of titikMenu) {
      // cari nilai scroll yang bikin kamera sampai di jarak itu
      let bawah = 0;
      let atas = 1;
      for (let i = 0; i < 30; i++) {
        const tengah = (bawah + atas) / 2;
        if (posisiRel(petaScroll(tengah)) * rel.getLength() < jarak)
          bawah = tengah;
        else atas = tengah;
      }
      el.style.top = `${(PORSI_AWAL + atas * (1 - PORSI_AWAL)) * (wadah.offsetHeight - window.innerHeight)}px`;
    }
  };
  taruhJangkar();
  const pengamat = new ResizeObserver(taruhJangkar);
  if (wadah) pengamat.observe(wadah);
  window.addEventListener("resize", taruhJangkar);
  const keDepan = new THREE.Vector3();
  const keFoto = new THREE.Vector3();

  // lapisan akhir
  const rasio = { value: 1 };
  const depthTexture = simpan(new THREE.DepthTexture(1, 1));
  const rt = simpan(
    new THREE.WebGLRenderTarget(1, 1, { samples: 4, depthTexture }),
  );
  const fokusJarak = { value: 16 };
  const blur = { value: 1 };
  const kilat = { value: 0 };
  const jejak = Array.from({ length: 24 }, () => new THREE.Vector4());
  // pendar: tali digambar sendiri di resolusi kecil, lalu di-blur
  const [p1, p2, p3, p4] = [0, 1, 2, 3].map(() =>
    simpan(new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })),
  );
  const uKabur = {
    gambar: { value: null },
    arah: { value: new THREE.Vector2() },
  };
  const kabur = new THREE.Mesh(
    simpan(new THREE.PlaneGeometry(2, 2)),
    bahan({
      vertexShader: LAYAR_VERT,
      fragmentShader: KABUR_FRAG,
      uniforms: uKabur,
      depthTest: false,
      depthWrite: false,
    }),
  );
  kabur.frustumCulled = false;
  const sapu = (dari, ke, x, y) => {
    uKabur.gambar.value = dari.texture;
    uKabur.arah.value.set(x, y);
    renderer.setRenderTarget(ke);
    renderer.render(kabur, camera);
  };
  const akhir = new THREE.Mesh(
    simpan(new THREE.PlaneGeometry(2, 2)),
    bahan({
      vertexShader: LAYAR_VERT,
      fragmentShader: AKHIR_FRAG,
      uniforms: {
        layar: { value: rt.texture },
        pendarDekat: { value: p1.texture },
        pendarJauh: { value: p3.texture },
        waktu,
        rasio,
        kilat,
        jejak: { value: jejak },
        kedalaman: { value: depthTexture },
        dekat: { value: camera.near },
        jauh: { value: camera.far },
        fokusJarak,
        blur,
        pendar,
        maju,
        lirik: { value: new THREE.Vector2() },
        portal: awalan.portal,
      },
      depthTest: false,
      depthWrite: false,
    }),
  );
  akhir.frustumCulled = false;
  const film = buatWarnaFilm({
    renderer,
    simpan,
    bahan,
    waktu,
    camera,
    kedalaman: depthTexture,
    // cahaya volumetrik keluar dari api tiap lentera
    lampu: titikLentera.map((t) => t.clone().setY(t.y + TINGGI_LENTERA * 0.52)),
    warnaLampu: nyala,
    kupu: kupuKupu.posisi,
    warnaKupu: kupuKupu.warna,
    kecil: kecil.sinema,
  });
  const genangan = buatGenanganPulau({
    scene,
    simpan,
    waktu,
    tanah: TANAH,
    z: PULAU_Z,
    lebar: PULAU_LEBAR,
    panjang: PULAU_PANJANG,
  });

  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    rt.setSize(w * dpr, h * dpr);
    p1.setSize(w >> 2, h >> 2);
    p2.setSize(w >> 2, h >> 2);
    p3.setSize(w >> 3, h >> 3);
    p4.setSize(w >> 3, h >> 3);
    film.ukur(w, h, dpr);
    camera.aspect = rasio.value = w / h;
    camera.fov = w < h ? 90 : 65;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  const diam = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kursor = new THREE.Vector2();
  const halus = new THREE.Vector2();
  let lama = null;
  let urutan = 0;
  const batasi = (n) => Math.max(-0.03, Math.min(0.03, n));
  const gerak = (e) => {
    if (diam) return;
    const x = e.clientX / window.innerWidth;
    const y = 1 - e.clientY / window.innerHeight;
    kursor.set(x * 2 - 1, y * 2 - 1);
    if (lama) {
      jejak[urutan++ % 24].set(
        x,
        y,
        batasi((x - lama.x) * 0.8),
        batasi((y - lama.y) * 0.8),
      );
    }
    lama = { x, y };
  };
  window.addEventListener("pointermove", gerak);

  const progres = () => {
    const el = document.getElementById(target) || document.documentElement;
    const r = el.getBoundingClientRect();
    const panjang = r.height - window.innerHeight;
    return panjang > 0 ? Math.max(0, Math.min(1, -r.top / panjang)) : 0;
  };

  const posisi = new THREE.Vector3();
  const depan = new THREE.Vector3();
  const arah = new THREE.Vector3();
  const nanti = new THREE.Vector3();
  let gulir = progres();
  let miring = 0;
  let babLama = "";
  let frame;
  const animasi = (ms) => {
    frame = requestAnimationFrame(animasi);
    waktu.value = diam ? 0 : ms / 1000;
    gulir += (progres() - gulir) * 0.06; // makin kecil makin halus
    // bagian awal scroll dipakai pulau pembuka, sisanya perjalanan seperti biasa
    const pembuka = Math.min(gulir / PORSI_AWAL, 1);
    const p = petaScroll(Math.max(gulir - PORSI_AWAL, 0) / (1 - PORSI_AWAL));
    halus.lerp(kursor, 0.05);
    akhir.material.uniforms.lirik.value.copy(halus);

    const antara = (a, b) => THREE.MathUtils.smoothstep(p, a, b);
    // meluncur di rel, lalu mengerem sebelum tabrakan
    const t =
      prasasti.lambat(kecil.lambat(posisiRel(p) * panjangRel)) / panjangRel;
    maju.value = t * panjangRel;
    rel.getPointAt(t, posisi);
    rel.getPointAt(Math.min(t + 0.035, 1), depan);
    // miring ke arah belokan, seperti roller coaster
    rel.getTangentAt(t, arah);
    rel.getTangentAt(Math.min(t + 0.04, 1), nanti);
    const belok = arah.x * nanti.z - arah.z * nanti.x; // positif = belok kanan
    miring += ((diam ? 0 : belok * MIRING) - miring) * 0.05;

    camera.position.copy(posisi).y += TINGGI;
    const s = Math.sin(miring);
    camera.up.set(-arah.z * s, Math.cos(miring), arah.x * s).normalize();
    camera.up
      .lerp(THREE.Object3D.DEFAULT_UP, antara(MUNCUL, TABRAK))
      .normalize();
    depan.y += TINGGI * 0.4;
    // di ujung, pandangan dikunci ke titik tabrakan
    depan.lerp(pusat, antara(MUNCUL - 0.04, MUNCUL + 0.14));
    // menoleh ke foto: bobotnya dihitung dari sisa jarak ke foto, jadi mulus
    keDepan.subVectors(depan, camera.position).normalize();
    let jarakFoto = 16;
    for (const { mesh, jarak } of daftarFoto) {
      const sisa = jarak - t * panjangRel; // jarak foto di depan kamera
      const w =
        TOLEH *
        (1 - THREE.MathUtils.smoothstep(sisa, 9, 22)) *
        THREE.MathUtils.smoothstep(sisa, 0, 7);
      if (w === 0) continue;
      keFoto.subVectors(mesh.position, camera.position);
      jarakFoto += (keFoto.length() - 16) * w;
      keDepan.lerp(keFoto.normalize(), w);
    }
    // di porto horizon dibuat tegak, transisinya pelan
    const porto =
      antara(berhenti[0] - 0.09, berhenti[0] - 0.01) *
      (1 -
        antara(
          berhenti[berhenti.length - 1],
          berhenti[berhenti.length - 1] + 0.09,
        ));
    camera.up.lerp(THREE.Object3D.DEFAULT_UP, porto).normalize();
    keDepan.normalize();
    kecil.kamera(camera, keDepan, t * panjangRel, waktu.value);
    // noleh ke batu prasasti di sabuk asteroid
    const batuDilihat = prasasti.kamera(
      camera,
      keDepan,
      t * panjangRel,
      waktu.value,
    );
    if (batuDilihat)
      jarakFoto = THREE.MathUtils.lerp(
        jarakFoto,
        batuDilihat.jarak,
        batuDilihat.w,
      );
    camera.lookAt(keDepan.add(camera.position));
    const jarakBingkai =
      pembuka < 1 ? awalan.kamera(camera, pembuka, keDepan) : 0;
    // fase: pembuka (tali saja) -> porto -> keluar (hijau)
    const masuk = berhenti[0];
    const keluar = berhenti[berhenti.length - 1];
    ganti.value = antara(keluar + 0.015, keluar + 0.11);
    // jarak fokus mengikuti foto yang sedang dilihat
    fokusJarak.value = pembuka < 0.6 ? Math.max(jarakBingkai, 8) : jarakFoto;
    blur.value = 1 - antara(keluar + 0.01, keluar + 0.07);
    camera.rotateY(-halus.x * 0.15); // lirik sedikit ikut kursor
    camera.rotateX(halus.y * 0.1);
    langit.position.copy(camera.position);
    langit.visible = p > MUNCUL - 0.02; // hitam sampai planet muncul

    const muncul = antara(MUNCUL, MUNCUL + 0.12);
    const dekat = THREE.MathUtils.clamp((p - MUNCUL) / (TABRAK - MUNCUL), 0, 1);
    const jarak = THREE.MathUtils.lerp(
      RADIUS * 2.7,
      RADIUS * 0.84,
      dekat ** 2.2,
    );
    const boom = THREE.MathUtils.clamp((p - TABRAK) / (1 - TABRAK), 0, 1);
    for (const [planet, sisi] of [
      [kiri, -1],
      [kanan, 1],
    ]) {
      planet.mesh.visible = planet.aura.visible = muncul > 0;
      planet.mesh.position.set(
        pusat.x + sisi * jarak,
        pusat.y - sisi * jarak * 0.18,
        pusat.z,
      );
      planet.aura.position.copy(planet.mesh.position);
      planet.aura.material.uniforms.kuat.value =
        muncul * (1 - Math.min(boom * 4, 1)) * 0.7;
      planet.u.muncul.value = muncul;
      planet.u.panas.value = antara(MUNCUL + 0.08, TABRAK);
      planet.u.pecah.value = boom;
      planet.u.putar.value = sisi * (waktu.value * 0.02 + p * 2);
    }
    ledakan.perbarui(boom, camera);
    for (const [uni, awal] of relKuat)
      uni.value = awal * (1 - 0.92 * antara(MUNCUL, TABRAK - 0.06));
    // kilat singkat pas benturan, bukan putih permanen
    kilat.value = diam
      ? 0
      : antara(TABRAK - 0.008, TABRAK + 0.006) *
        (1 - antara(TABRAK + 0.008, TABRAK + 0.06));
    const getar = diam
      ? 0
      : antara(TABRAK - 0.1, TABRAK) * (1 - antara(TABRAK + 0.01, 0.98));
    camera.position.x += (Math.random() - 0.5) * getar * 1.4;
    camera.position.y += (Math.random() - 0.5) * getar * 1.4;

    // ----- lampu -----
    // 0: cahaya malam yang ikut di depan kamera
    camera.getWorldDirection(keFoto).multiplyScalar(14).add(camera.position);
    lampuPos[0].set(keFoto.x, keFoto.y + 4, keFoto.z, 16);
    lampuWarna[0]
      .copy(ungu)
      .lerp(hijau, ganti.value)
      .multiplyScalar(TERANG_MALAM * (1 - muncul));
    // lentera: nyalanya sedikit berkedip
    lentera.forEach((warna, i) => {
      const kedip = diam
        ? 1
        : 0.92 + 0.08 * Math.sin(waktu.value * 7 + i * 2.3);
      warna.copy(nyala).multiplyScalar(TERANG_LENTERA * kedip);
    });
    // dua terakhir: cahaya dari planet
    [
      [kiri, biru],
      [kanan, oranye],
    ].forEach(([planet, warna], i) => {
      const { x, y, z } = planet.mesh.position;
      lampuPos[1 + JUMLAH_LENTERA + i].set(x, y, z, 220);
      lampuWarna[1 + JUMLAH_LENTERA + i]
        .copy(warna)
        .multiplyScalar(TERANG_PLANET * muncul * (1 - 0.7 * boom));
    });

    gerakkanBatu(waktu.value);
    kupuKupu.perbarui(waktu.value);
    for (const j of jejak) {
      j.z *= 0.94;
      j.w *= 0.94;
    }
    // titik sumber cahaya: sepotong tali di sekitar kamera
    const panjangNow = rel.getLength();
    const awal =
      Math.floor((t * panjangNow) / JARAK_SINAR) * JARAK_SINAR -
      JARAK_SINAR * 2;
    taliTitik.forEach((titik, i) => {
      const u = (awal + i * JARAK_SINAR) / panjangNow;
      rel.getPointAt(THREE.MathUtils.clamp(u, 0, 1), titik);
    });
    const jauhTabrak = 1 - 0.92 * antara(MUNCUL, TABRAK - 0.06);
    // di pulau besar (blur.value = 1) tali & bintang dikalemin
    const taliKalem = 1 - REDUP_TALI * blur.value;
    pendar.value = taliKalem;
    redup.value = 1 - REDUP_BINTANG * blur.value;
    for (const [uni, awalKuat] of relKuat)
      uni.value = awalKuat * jauhTabrak * (1 - 0.55 * blur.value);
    taliWarna
      .copy(warnaTali)
      .multiplyScalar(SINAR_TALI * jauhTabrak * taliKalem);

    // di pembuka talinya dibiarkan berpendar penuh
    const terangAwal = awalan.atur(camera, pembuka); // 1 = masih di bumi
    redup.value *= 1 - 0.8 * terangAwal; // bintang dikalemin di senja
    senja.value = terangAwal;
    // efek pulau besar: mati di pembuka, memudar waktu keluar dari porto
    const diPulau = (1 - terangAwal) * blur.value;
    genangan.visible = diPulau > 0.01;
    pendar.value = THREE.MathUtils.lerp(pendar.value, 1, terangAwal);

    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);

    camera.layers.set(1);
    renderer.setRenderTarget(p1);
    renderer.render(scene, camera);
    camera.layers.set(0);
    const l = window.innerWidth;
    const tg = window.innerHeight;
    sapu(p1, p2, 4 / l, 0);
    sapu(p2, p1, 0, 4 / tg);
    sapu(p1, p4, 12 / l, 0);
    sapu(p4, p3, 0, 12 / tg);
    renderer.setRenderTarget(film.target);
    renderer.render(akhir, camera);
    // gerimis digambar di atas hasil blur
    if (awalan.hujan.visible) {
      renderer.autoClear = false;
      renderer.render(awalan.hujan, camera);
      renderer.autoClear = true;
    }
    // bloom, cahaya volumetrik, color grading
    film.gambar(diPulau);
    // kapsul digambar paling akhir, di atas hasil blur
    renderer.autoClear = false;
    renderer.render(kecil.atas, camera);
    renderer.autoClear = true;
    // kasih tahu halaman, kamera sekarang ada di bagian mana
    let bab = "awal";
    if (pembuka >= 0.9) {
      bab = "pulau";
      daftarFoto.forEach(({ jarak }, i) => {
        const sisa = jarak - t * panjangRel; // jarak foto di depan kamera
        // judul proyek terakhir dipertahankan sampai proyek berikutnya dekat
        if (sisa < 20) bab = `foto${i + 1}`;
      });
      if (p >= TABRAK)
        bab = "tabrakan"; // sudah meledak
      else if (p > (MUNCUL + TABRAK) / 2) bab = "incursion";
      else if (p > MUNCUL) bab = "kaget";
      else if (p > SABUK_MULAI - 0.012) bab = "service";
      else if (posisi.z < -215) bab = "kecil"; // tetap "About Me" sampai sabuk batu
    }
    if (bab !== babLama) {
      babLama = bab;
      window.dispatchEvent(new CustomEvent("bab", { detail: bab }));
    }
  };
  frame = requestAnimationFrame(animasi);

  return () => {
    selesai = true;
    kecil.bersihkan();
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", gerak);
    window.removeEventListener("resize", taruhJangkar);
    pengamat.disconnect();
    titikMenu.forEach(({ el }) => el.remove());
    buang.forEach((x) => x.dispose());
    renderer.dispose();
  };
}

// target = id elemen yang jadi patokan scroll
export default function BgRel({ target = "cerita" }) {
  const ref = useRef(null);
  useEffect(() => mulaiBg(ref.current, target), [target]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="fixed inset-0 z-0 h-full w-full bg-black"
    />
  );
}
