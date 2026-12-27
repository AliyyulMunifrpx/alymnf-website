import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SOFA } from "./data.js";
import { LAMPU, kenaLampu } from "./cahaya.js";

const WARNA = "#3b2f2a";
export const Z_TIANG = -0.45; // tiang berdiri di belakang sofa
export const xTiang = ({ lebar }) => -lebar / 2 - 0.16;

export default function Lampu({ geser, aktif, gelap }) {
  const tiang = useRef();
  const lengan = useRef();
  const kap = useRef();
  const rantai = useRef();
  const bandul = useRef();
  const bola = useRef();
  const diri = useRef({
    x: xTiang(SOFA[aktif]),
    bentuk: "",
    waktu: 0,
    gelap: false,
  });
  const logam = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ color: WARNA, toneMapped: false });
    kenaLampu(m);
    return m;
  }, []);

  useFrame(({ camera, size, gl }, dt) => {
    const d = diri.current;
    const { diam, rantai: r } = geser.current;
    if (!r) return;

    d.x = diam
      ? xTiang(SOFA[aktif])
      : THREE.MathUtils.damp(d.x, xTiang(SOFA[aktif]), 6, dt);
    const puncak = r.diam.y + 0.46; // tinggi bibir kap
    const kx = r.diam.x - 0.06;
    const kz = r.diam.z;

    tiang.current.position.set(d.x, 0, Z_TIANG);
    // lengkungan hanya dibuat ulang kalau posisinya berubah
    const bentuk = [d.x, kx, puncak, kz].map((v) => v.toFixed(3)).join();
    if (bentuk !== d.bentuk) {
      d.bentuk = bentuk;
      const kurva = new THREE.CubicBezierCurve3(
        new THREE.Vector3(d.x, 0, Z_TIANG),
        new THREE.Vector3(d.x, puncak + 0.55, Z_TIANG),
        new THREE.Vector3(kx, puncak + 0.55, kz),
        new THREE.Vector3(kx, puncak + 0.14, kz),
      );
      lengan.current.geometry.dispose();
      lengan.current.geometry = new THREE.TubeGeometry(kurva, 60, 0.014, 8);
    }
    kap.current.position.set(kx, puncak, kz);

    // rantai dari dalam kap ke bandul
    const atas = new THREE.Vector3(r.diam.x, puncak + 0.03, r.diam.z);
    const bawah = r.ujung.clone();
    bawah.y -= 0.1;
    bandul.current.position.copy(bawah);
    const arah = atas.sub(bawah);
    rantai.current.position.copy(bawah).addScaledVector(arah, 0.5);
    rantai.current.scale.y = arah.length();
    rantai.current.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      arah.normalize(),
    );

    // saat gelap: mati sebentar, berkedip, lalu menyala
    if (gelap !== d.gelap) Object.assign(d, { gelap, waktu: 0 });
    d.waktu += Math.min(dt, 0.05);
    const w = d.waktu;
    const nyala = !gelap
      ? 0
      : diam || w > 0.34
        ? 1
        : w < 0.16
          ? 0
          : w < 0.22
            ? 0.9
            : 0.1;
    LAMPU.uGelap.value = gelap ? 1 : 0;
    LAMPU.uNyala.value = nyala;
    LAMPU.uLampu.value.set(kx + 0.1, puncak + 0.05, kz + 0.1);
    bola.current.material.color
      .set("#b9ada0")
      .lerp(new THREE.Color("#fff1cf"), nyala);

    // posisi lampu di layar, untuk pendar di latar
    const layar = new THREE.Vector3(kx, puncak, kz).project(camera);
    const latar = gl.domElement.closest("[data-latar]");
    latar?.style.setProperty("--lx", `${((layar.x + 1) / 2) * size.width}px`);
    latar?.style.setProperty("--ly", `${((1 - layar.y) / 2) * size.height}px`);
    latar?.style.setProperty("--nyala", nyala);
  });

  return (
    <>
      <mesh ref={tiang} material={logam}>
        <cylinderGeometry args={[0.16, 0.17, 0.035, 32]} />
      </mesh>
      <mesh ref={lengan} material={logam} frustumCulled={false} />
      <group ref={kap}>
        <mesh material={logam}>
          <sphereGeometry
            args={[0.17, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]}
          />
        </mesh>
        <mesh ref={bola} position-y={0.005}>
          <sphereGeometry args={[0.065, 20, 12]} />
          <meshBasicMaterial toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={rantai} material={logam}>
        <cylinderGeometry args={[0.004, 0.004, 1, 6]} />
      </mesh>
      <mesh ref={bandul} material={logam}>
        <sphereGeometry args={[0.02, 16, 12]} />
      </mesh>
    </>
  );
}
