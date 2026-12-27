import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import Karakter from "./Karakter.jsx";
import { potretSofa } from "./Foto.js";
import { DURASI_GESER, DURASI_MASUK, SOFA } from "./data.js";

const TURUN = 0.22; // makin besar, sofa makin turun
const DEPAN = 0.33; // semua sofa dirapatkan ke garis depan ini
const SUDUT_KAMERA = 0.16; // tinggi pandangan awal (radian)

// samakan ukuran & posisi semua sofa, sekaligus cari tinggi dudukannya
function siapkanSofa(asli, { lebar, putar, pojok = 0 }) {
  const model = asli.clone(true);
  model.traverse((o) => {
    if (o.isMesh) o.material = o.material.clone();
  });
  model.rotation.y += putar;
  const dalam = new THREE.Group();
  dalam.add(model);
  let kotak = new THREE.Box3().setFromObject(dalam);
  dalam.scale.setScalar(lebar / (kotak.max.x - kotak.min.x));
  kotak = new THREE.Box3().setFromObject(dalam);
  dalam.position.set(
    -(kotak.min.x + kotak.max.x) / 2,
    -kotak.min.y,
    DEPAN - kotak.max.z,
  );
  dalam.updateMatrixWorld(true);
  // cari tepi depan di tempat duduk (penting untuk sofa melengkung)
  const sinar = new THREE.Raycaster();
  let tepi = DEPAN;
  if (pojok) {
    const kena = [0.2, 0.3, 0.4, 0.5].flatMap((y) => {
      sinar.set(new THREE.Vector3(pojok, y, 3), new THREE.Vector3(0, 0, -1));
      return sinar.intersectObject(dalam, true).slice(0, 1);
    });
    if (kena.length) tepi = Math.max(...kena.map((k) => k.point.z));
  }
  sinar.set(
    new THREE.Vector3(pojok, 3, tepi - 0.25),
    new THREE.Vector3(0, -1, 0),
  );
  const dudukan = sinar.intersectObject(dalam, true)[0]?.point.y ?? 0.45;
  const tempat = { x: pojok, y: dudukan, z: tepi - 0.35 };
  // titik putar di tengah sofa
  const poros = DEPAN - (kotak.max.z - kotak.min.z) / 2;
  dalam.position.z -= poros;
  const wadah = new THREE.Group();
  wadah.position.z = poros;
  wadah.add(dalam);
  return { wadah, tempat, poros };
}

export default function Adegan({
  aktif,
  arah,
  warna,
  tarik,
  minta,
  onTepuk,
  onFoto,
  onSiap,
  onDuduk,
  ruang,
}) {
  // dipanggil sekali setelah semua model termuat
  useEffect(() => onSiap(), []);
  const sisip = useRef(0); // 0..1 = seberapa jauh tampilan detail
  const panel = useRef(0); // lebar panel terakhir
  const gltf = useGLTF(SOFA.map((s) => s.model));
  const sofa = useMemo(
    () => gltf.map((g, i) => siapkanSofa(g.scene, SOFA[i])),
    [gltf],
  );
  const tempat = useMemo(() => sofa.map((s) => s.tempat), [sofa]);
  const geser = useRef({
    dari: aktif,
    ke: aktif,
    p: 0, // mulai dari 0: sofa pertama masuk dari kanan
    durasi: DURASI_MASUK,
    berdiri: false,
    jalanGeser: false,
    jarak: 4,
    diam: false,
    bolehPutar: true,
    sudut: [],
    poros: [],
  });
  const kamera = useRef({ jauh: 6, naik: SUDUT_KAMERA });

  useLayoutEffect(() => {
    sofa.forEach(({ wadah }, i) =>
      wadah.traverse((o) => {
        if (o.isMesh && (!SOFA[i].kain || o.material.name === SOFA[i].kain))
          o.material.color.set(warna).multiplyScalar(SOFA[i].terang);
      }),
    );
  }, [sofa, warna]);

  // foto dari berbagai sisi untuk panel detail
  useEffect(() => {
    if (minta) onFoto(potretSofa(sofa[aktif].wadah.children[0]));
  }, [sofa, aktif, warna, minta]);

  // atur kamera, dan jarak geser supaya sofa lama benar-benar keluar layar
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const rasio = size.width / size.height;
    const setengah = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const jauh = Math.max(3.7 / (2 * setengah * rasio), 2.8 / (2 * setengah));
    kamera.current.jauh = jauh;
    geser.current.jarak = setengah * jauh * rasio + 1.8;
  }, [camera, size]);

  // prioritas -1 supaya carousel dihitung sebelum karakter
  useFrame((_, dt) => {
    const g = geser.current;
    g.diam = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // tunggu karakter berdiri (dan geseran sebelumnya selesai)
    if (g.ke !== aktif && g.p >= 1 && (g.berdiri || g.diam))
      Object.assign(g, {
        dari: g.ke,
        ke: aktif,
        p: 0,
        arah,
        durasi: DURASI_GESER,
      });

    const ease = (p) => THREE.MathUtils.smoothstep(p, 0, 1);
    g.jalanGeser = g.p < 1;
    g.p = g.diam ? 1 : Math.min(1, g.p + Math.min(dt, 0.05) / g.durasi);
    const baru = ease(g.p);

    // drag: kiri-kanan memutar sofa, atas-bawah menaikkan pandangan
    const k = kamera.current;
    const boleh = !minta && g.bolehPutar && g.p >= 1;
    if (boleh) {
      g.sudut[g.ke] = (g.sudut[g.ke] ?? 0) + tarik.current.x * 0.01;
      k.naik = THREE.MathUtils.clamp(
        k.naik + tarik.current.y * 0.005,
        0.03,
        1.1,
      );
    } else k.naik = THREE.MathUtils.damp(k.naik, SUDUT_KAMERA, 6, dt);
    tarik.current.x = tarik.current.y = 0;

    const tengah = 0.55 + TURUN;
    camera.position.set(
      0,
      tengah + Math.sin(k.naik) * k.jauh,
      Math.cos(k.naik) * k.jauh,
    );
    camera.lookAt(0, tengah, 0);

    // saat detail: perbesar, sofa di kanan panel dan sebagian keluar layar
    const { width, height } = size;
    const s = (sisip.current = g.diam
      ? ruang
        ? 1
        : 0
      : THREE.MathUtils.damp(sisip.current, ruang ? 1 : 0, 5, dt));
    if (ruang) panel.current = ruang;
    camera.clearViewOffset();
    if (s > 0.001) {
      camera.updateMatrixWorld();
      const { lebar, pojok } = SOFA[g.ke];
      const layar = (x, y) => {
        const v = new THREE.Vector3(x, y, DEPAN).project(camera);
        return [((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height];
      };
      const [kiri, lantai] = layar(-lebar / 2, 0);
      const lebarPx = layar(lebar / 2, 0)[0] - kiri;
      const tinggiPx = lantai - layar(-lebar / 2, 1.5)[1];
      const sisa = width - panel.current;
      const muat = (height * 0.82) / tinggiPx; // kepala tidak boleh terpotong
      // sofa panjang: sekitar separuh terlihat. kursi: utuh, hanya mendekat
      const zoom = pojok
        ? Math.min(muat, (2 * (sisa - 40)) / lebarPx)
        : Math.min(muat, (sisa * 0.7) / lebarPx);
      const x = pojok
        ? kiri - (panel.current + 40) / zoom
        : kiri + lebarPx / 2 - (panel.current + sisa / 2) / zoom;
      const y = lantai - (height * 0.93) / zoom;
      const z = THREE.MathUtils.lerp(1, zoom, s);
      camera.setViewOffset(width, height, x * s, y * s, width / z, height / z);
    }

    sofa.forEach(({ wadah, poros }, i) => {
      g.poros[i] = poros;
      // sofa yang tidak tampil pelan-pelan kembali menghadap depan
      const s = g.sudut[i] ?? 0;
      // saat detail dibuka, sofa yang tampil juga kembali ke depan
      if (i !== g.ke || minta)
        g.sudut[i] = THREE.MathUtils.damp(
          Math.atan2(Math.sin(s), Math.cos(s)),
          0,
          8,
          dt,
        );
      wadah.rotation.y = g.sudut[i] ?? 0;
      wadah.visible = i === g.ke || (i === g.dari && g.p < 1);
      wadah.position.x =
        i === g.ke
          ? (g.arah ?? 1) * (1 - baru) * g.jarak
          : -(g.arah ?? 1) * baru * g.jarak;
    });
  }, -1);

  return (
    <>
      <ambientLight intensity={0.9} />
      <hemisphereLight args={["#ffffff", "#8a7f75", 0.7]} />
      <directionalLight position={[2, 4, 3]} intensity={1.6} />
      {sofa.map(({ wadah }, i) => (
        <primitive key={SOFA[i].model} object={wadah} />
      ))}
      <Karakter
        geser={geser}
        aktif={aktif}
        tempat={tempat}
        warna={warna}
        minta={minta}
        onTepuk={onTepuk}
        onDuduk={onDuduk}
      />
      {/* bayangan tipis di lantai */}
      <ContactShadows
        position={[0, -0.005, 0]}
        opacity={0.7}
        scale={10}
        blur={1.6}
        far={1.2}
        resolution={1024}
      />
    </>
  );
}

SOFA.forEach((s) => useGLTF.preload(s.model));
