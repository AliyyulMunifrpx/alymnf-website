"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// ===== ATUR TABRAKAN =====
const DATANG = 3; // detik sampai tabrakan
const ULANG = 11; // detik sampai diulang
const JARAK_AWAL = 4.5;
const PECAHAN = 22; // jumlah pecahan per bumi
const LEMPAR = 2.6; // seberapa jauh pecahan terlempar
const DEBU = 2500;

const acak = (a, b) => a + Math.random() * (b - a);

// bagi segitiga ke titik benih terdekat, jadi bumi bisa pecah
function buatPecahan(meshes) {
  const benih = Array.from({ length: PECAHAN }, () =>
    new THREE.Vector3().randomDirection(),
  );
  const pecahan = benih.map((arah) => ({ arah, bagian: [] }));
  const v = new THREE.Vector3();

  meshes.forEach(({ geometry, material }) => {
    const pos = geometry.attributes.position;
    const idx = geometry.index.array;
    const kelompok = benih.map(() => []);

    for (let i = 0; i < idx.length; i += 3) {
      v.set(0, 0, 0);
      for (let j = 0; j < 3; j++) {
        v.x += pos.getX(idx[i + j]);
        v.y += pos.getY(idx[i + j]);
        v.z += pos.getZ(idx[i + j]);
      }
      v.normalize();
      let pilih = 0;
      for (let s = 1; s < PECAHAN; s++)
        if (v.dot(benih[s]) > v.dot(benih[pilih])) pilih = s;
      kelompok[pilih].push(idx[i], idx[i + 1], idx[i + 2]);
    }

    kelompok.forEach((list, s) => {
      if (!list.length) return;
      const g = new THREE.BufferGeometry();
      // atribut dipakai bareng, cuma index yang beda
      Object.entries(geometry.attributes).forEach(([k, a]) =>
        g.setAttribute(k, a),
      );
      g.setIndex(list);
      pecahan[s].bagian.push({ g, material });
    });
  });
  return pecahan;
}

export default function EarthCollision({ src = "/earth.glb", className = "" }) {
  const wadah = useRef(null);

  useEffect(() => {
    const el = wadah.current;
    const scene = new THREE.Scene();
    const kamera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    const matahari = new THREE.DirectionalLight(0xffffff, 3);
    matahari.position.set(2, 3, 5);
    const kilat = new THREE.PointLight(0xff7a20, 0, 30);
    scene.add(matahari, kilat, new THREE.AmbientLight(0xffffff, 0.35));

    const bola = (warna) =>
      new THREE.Mesh(
        new THREE.SphereGeometry(1, 32, 32),
        new THREE.MeshBasicMaterial({
          color: warna,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
    const ledakan = bola(0xffc070);
    scene.add(ledakan);

    const cincin = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1, 96),
      new THREE.MeshBasicMaterial({
        color: 0xffd9a0,
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    cincin.rotation.y = Math.PI / 2 - 0.35;
    scene.add(cincin);

    // debu panas yang muncrat dari titik tabrak
    const kecepatan = Array.from({ length: DEBU }, () => {
      const v = new THREE.Vector3().randomDirection();
      v.x *= 0.35;
      return v.multiplyScalar(acak(0.4, 4.5));
    });
    const geoDebu = new THREE.BufferGeometry();
    geoDebu.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(DEBU * 3), 3),
    );
    const debu = new THREE.Points(
      geoDebu,
      new THREE.PointsMaterial({
        color: 0xff9a3c,
        size: 0.035,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    debu.frustumCulled = false;
    scene.add(debu);

    const planet = [];
    let batal = false;
    let mulai = null;

    new GLTFLoader().load(src, (gltf) => {
      if (batal) return;
      gltf.scene.updateMatrixWorld(true);
      const meshes = [];
      gltf.scene.traverse((o) => {
        if (o.isMesh)
          meshes.push({
            geometry: o.geometry.clone().applyMatrix4(o.matrixWorld),
            material: o.material,
          });
      });

      // samakan ukuran: pusat di 0, radius 1
      const kotak = new THREE.Box3();
      meshes.forEach(({ geometry }) => {
        geometry.computeBoundingBox();
        kotak.union(geometry.boundingBox);
      });
      const tengah = kotak.getCenter(new THREE.Vector3());
      const skala = 2 / kotak.getSize(new THREE.Vector3()).x;
      meshes.forEach(({ geometry }) => {
        geometry.translate(-tengah.x, -tengah.y, -tengah.z);
        geometry.scale(skala, skala, skala);
      });

      const dasar = buatPecahan(meshes);

      [-1, 1].forEach((sisi) => {
        const grup = new THREE.Group();
        const inti = bola(0xff4a0a);
        grup.add(inti);
        const pecahan = dasar.map(({ arah, bagian }) => {
          const poros = new THREE.Group();
          bagian.forEach(({ g, material }) => {
            const m = new THREE.Mesh(g, material);
            m.position.copy(arah).negate();
            m.frustumCulled = false;
            poros.add(m);
          });
          grup.add(poros);
          return {
            poros,
            arah,
            laju: acak(0.4, 1),
            putar: new THREE.Vector3().randomDirection(),
          };
        });
        scene.add(grup);
        planet.push({ grup, inti, pecahan, sisi });
      });
    });

    const ukur = () => {
      const { clientWidth: w, clientHeight: h } = el;
      renderer.setSize(w, h);
      kamera.aspect = w / h || 1;
      // layar sempit: kamera dimundurin biar dua bumi kelihatan
      kamera.userData.z = Math.max(8, 11 / kamera.aspect);
      kamera.updateProjectionMatrix();
    };
    const pengamat = new ResizeObserver(ukur);
    pengamat.observe(el);
    ukur();

    const ulangi = () => (mulai = null);
    el.addEventListener("click", ulangi);

    renderer.setAnimationLoop((ms) => {
      if (!planet.length) return;
      mulai ??= ms;
      const t = ((ms - mulai) / 1000) % ULANG;
      const s = Math.max(0, t - DATANG); // detik setelah tabrakan
      const kena = t >= DATANG;
      const p = Math.min(t / DATANG, 1);

      planet.forEach(({ grup, inti, pecahan, sisi }) => {
        const x = 0.85 + (JARAK_AWAL - 0.85) * (1 - p ** 2.5);
        grup.position.x = sisi * (x + s * 0.12);
        grup.rotation.y = t * 0.35 * sisi;

        inti.visible = kena;
        inti.scale.setScalar(Math.max(0.01, 0.75 - s * 0.09));
        inti.material.opacity = Math.max(0, 1 - s / 7);

        // arah tumbukan, dihitung di koordinat planet yang lagi muter
        const depan = new THREE.Vector3(-sisi, 0, 0).applyAxisAngle(
          new THREE.Vector3(0, 1, 0),
          -grup.rotation.y,
        );
        pecahan.forEach(({ poros, arah, laju, putar }) => {
          const tunda = (1 - arah.dot(depan)) * 0.25; // sisi belakang pecah belakangan
          const u = Math.max(0, s - tunda);
          const jauh = LEMPAR * laju * (1 - Math.exp(-u * 0.8)) + u * 0.08;
          poros.position.copy(arah).multiplyScalar(1 + jauh);
          poros.quaternion.setFromAxisAngle(putar, u * laju * 1.3);
        });
      });

      ledakan.visible = cincin.visible = debu.visible = kena;
      ledakan.scale.setScalar(0.3 + s * 3);
      ledakan.material.opacity = Math.max(0, 1 - s * 1.4);
      cincin.scale.setScalar(0.5 + s * 3.2);
      cincin.material.opacity = Math.max(0, 0.9 - s * 0.45);
      kilat.intensity = kena ? 90 * Math.exp(-s * 0.9) : 0;

      const titik = geoDebu.attributes.position;
      const d = 1 - Math.exp(-s * 0.7);
      kecepatan.forEach((v, i) =>
        titik.setXYZ(i, v.x * d * 1.6, v.y * d * 1.6, v.z * d * 1.6),
      );
      titik.needsUpdate = true;
      debu.material.opacity = Math.max(0, 1 - s / 6);

      const getar = kena ? 0.25 * Math.exp(-s * 3) : 0;
      kamera.position.set(
        acak(-getar, getar),
        1.2 + acak(-getar, getar),
        kamera.userData.z,
      );
      kamera.lookAt(0, 0, 0);
      renderer.render(scene, kamera);
    });

    return () => {
      batal = true;
      renderer.setAnimationLoop(null);
      pengamat.disconnect();
      el.removeEventListener("click", ulangi);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [src]);

  return (
    <div
      ref={wadah}
      className={`h-screen w-full cursor-pointer bg-black ${className}`}
    />
  );
}
